// src/jimeng.ts
import axios from 'axios';
import { Signer } from '@volcengine/openapi';

const ENDPOINT = 'https://visual.volcengineapi.com';
const SERVICE = 'cv';
const REGION = 'cn-north-1';
const VERSION = '2022-08-31';
const REQ_KEY = 'jimeng_t2i_v40' as const;

export type SubmitBody = {
  image_urls?: string[];           // 0~10 张
  prompt: string;                  // 建议 <= 800 字符
  size?: number;                   // 面积（如 2048*2048）
  width?: number;                  // 与 height 同传才生效
  height?: number;
  scale?: number;                  // 0~1，默认 0.5
  force_single?: boolean;          // 默认 false
  min_ratio?: number;              // 宽/高下限，默认 1/3
  max_ratio?: number;              // 宽/高上限，默认 3
};

export type SubmitResp = {
  code: number;
  message: string;
  status?: number;
  request_id?: string;
  time_elapsed?: string;
  data?: { task_id: string };
};

export type QueryBody = {
  task_id: string;
  // 透传的 JSON 字符串，可配置水印等（选填）
  // e.g. "{\"logo_info\":{\"add_logo\":true,...},\"return_url\":true}"
  req_json?: string;
};

export type QueryResp = {
  code: number;
  message: string;
  status?: number;
  request_id?: string;
  time_elapsed?: string;
  data?: {
    binary_data_base64: string[] | null;
    image_urls: string[] | null;         // 有效期 24h（当 return_url=true）
    status: 'in_queue'|'generating'|'done'|'not_found'|'expired';
  };
};

function getCreds() {
  const accessKeyId = process.env.VOLC_ACCESS_KEY || '';
  const secretKey = process.env.VOLC_SECRET_KEY || '';
  const sessionToken = process.env.VOLC_SESSION_TOKEN; // 可选
  if (!accessKeyId || !secretKey) {
    throw new Error('缺少 AK/SK：请设置 VOLC_ACCESS_KEY / VOLC_SECRET_KEY');
  }
  return { accessKeyId, secretKey, sessionToken };
}

async function signedRequest<T>(
  action: string,
  bodyObj: unknown,
): Promise<T> {
  const url = new URL(ENDPOINT);
  url.searchParams.set('Action', action);
  url.searchParams.set('Version', VERSION);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Host: url.host,
  };

  const requestData = {
    region: REGION,
    method: 'POST' as const,
    pathname: '/',                 // 该域名路径为根
    params: Object.fromEntries(url.searchParams.entries()),
    headers,
    body: JSON.stringify(bodyObj ?? {}),
  };

  const signer = new Signer(requestData, SERVICE);
  const { accessKeyId, secretKey, sessionToken } = getCreds();
  signer.addAuthorization({ accessKeyId, secretKey, sessionToken }); // 注入签名头

  // 使用 axios 发起请求，保持对非 2xx 的响应处理
  const response = await axios.post(url.toString(), requestData.body, {
    headers: requestData.headers,
    validateStatus: () => true,
  });
  return response.data as T;
}

/** 提交任务：返回 task_id */
export async function submitTask(body: SubmitBody): Promise<SubmitResp> {
  const payload = { ...body, req_key: REQ_KEY };
  return signedRequest<SubmitResp>('CVSync2AsyncSubmitTask', payload);
}

/** 查询任务：根据 task_id 取结果 */
export async function queryTask(body: QueryBody): Promise<QueryResp> {
  const payload = { ...body, req_key: REQ_KEY };
  return signedRequest<QueryResp>('CVSync2AsyncGetResult', payload);
}

/** 轮询工具：直到 done/not_found/expired 或超时 */
export async function waitForDone(
  taskId: string,
  {
    intervalMs = 3000,
    timeoutMs = 120000, // 2 分钟
    withUrl = true,     // 是否返回图片 URL
    addLogo = false,    // 是否加“AI生成”水印
    logoText = '',
  }: {
    intervalMs?: number;
    timeoutMs?: number;
    withUrl?: boolean;
    addLogo?: boolean;
    logoText?: string;
  } = {}
): Promise<QueryResp> {
  const start = Date.now();
  console.log('waitForDone', taskId, withUrl, addLogo, logoText);

  // 可选：查询时的 req_json（示例包含水印、是否返回 URL）
  const reqJsonObj = {
    return_url: withUrl,
    logo_info: addLogo ? {
      add_logo: true,
      position: 0,     // 右下
      language: 0,     // 中文
      opacity: 1,
      logo_text_content: logoText || 'AI生成',
    } : undefined,
  };
  const req_json = JSON.stringify(reqJsonObj);

  while (Date.now() - start < timeoutMs) {
    const resp = await queryTask({
      task_id: taskId,
      req_json,
    });

    if (!resp.data) return resp;
    const st = resp.data.status;
    if (st === 'done' || st === 'not_found' || st === 'expired') {
      return resp;
    }
    await new Promise(r => setTimeout(r, intervalMs));
  }
  throw new Error('等待结果超时');
}
