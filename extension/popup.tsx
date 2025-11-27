import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";

const DEFAULT_BASE_URL = "http://localhost:3000";

const STORAGE_KEYS = {
	base: "moricho:apiBase",
	token: "moricho:token",
	email: "moricho:email",
	history: "moricho:history",
};

type HistoryItem = {
	id: string;
	summary: string;
	prompt: string;
	createdAt: number;
};

type Status = { message: string; isError?: boolean };

function loadHistory(): HistoryItem[] {
	try {
		const stored = localStorage.getItem(STORAGE_KEYS.history);
		return stored ? (JSON.parse(stored) as HistoryItem[]) : [];
	} catch {
		return [];
	}
}

function persistHistory(items: HistoryItem[]) {
	localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(items));
}

function uid() {
	// 兼容早期浏览器
	// biome-ignore lint/suspicious/noExplicitAny: 兼容旧环境
	return (crypto as any)?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
}

function usePersistentState<T>(key: string, initial: T): [T, (v: T) => void] {
	const [value, setValue] = useState<T>(() => {
		const stored = localStorage.getItem(key);
		return stored ? (JSON.parse(stored) as T) : initial;
	});

	useEffect(() => {
		localStorage.setItem(key, JSON.stringify(value));
	}, [key, value]);

	return [value, setValue];
}

function App() {
	const [apiBase, setApiBase] = usePersistentState(
		STORAGE_KEYS.base,
		DEFAULT_BASE_URL,
	);
	const [token, setToken] = usePersistentState(STORAGE_KEYS.token, "");
	const [email, setEmail] = usePersistentState(STORAGE_KEYS.email, "");
	const [history, setHistory] = useState<HistoryItem[]>(() => loadHistory());

	const [form, setForm] = useState({
		summarySceneDescription: "",
		detailSceneDescription: "",
		detailCameraAngle: "",
		characterDescription: "",
		detailItemsDescription: "",
		styleName: "",
		styleDescription: "",
		styleKeywords: "",
	});
	const [output, setOutput] = useState("");
	const [lengthHint, setLengthHint] = useState("");
	const [status, setStatus] = useState<Status | null>(null);

	const loggedIn = Boolean(token);

	const steps = useMemo(
		() => [
			{ title: "配置并登录", desc: "填写 API 地址与账号，获取插件 token" },
			{
				title: "填写分镜要素",
				desc: "场景概要、细节、镜头、人物、物品、风格",
			},
			{ title: "生成并复制", desc: "生成提示词，复制到即梦等页面使用" },
		],
		[],
	);

	useEffect(() => {
		persistHistory(history);
	}, [history]);

	const updateStatus = (message: string, isError = false) =>
		setStatus({ message, isError });

	const handleInput = (
		event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
	) => {
		const { name, value } = event.target;
		setForm((prev) => ({ ...prev, [name]: value }));
	};

	const handleBaseChange = (event: React.ChangeEvent<HTMLInputElement>) => {
		const value = event.target.value.trim() || DEFAULT_BASE_URL;
		setApiBase(value);
		updateStatus(`已更新 API 基地址为 ${value}`);
	};

	const handleLogin = async (event: React.FormEvent) => {
		event.preventDefault();
		if (!formLogin.email || !formLogin.password) {
			updateStatus("请输入邮箱和密码", true);
			return;
		}

		updateStatus("登录中...");
		try {
			const resp = await fetch(
				new URL("/api/plugin/login", apiBase).toString(),
				{
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						email: formLogin.email,
						password: formLogin.password,
					}),
				},
			);

			if (!resp.ok) {
				const text = await resp.text();
				throw new Error(text || "登录失败");
			}

			const data = (await resp.json()) as { token: string };
			setToken(data.token);
			setEmail(formLogin.email);
			updateStatus("登录成功，可以生成提示词了");
		} catch (error) {
			console.error(error);
			updateStatus(
				error instanceof Error ? error.message : "登录失败，请稍后再试",
				true,
			);
		}
	};

	const [formLogin, setFormLogin] = useState({ email: "", password: "" });
	const handleLoginChange = (event: React.ChangeEvent<HTMLInputElement>) => {
		const { name, value } = event.target;
		setFormLogin((prev) => ({ ...prev, [name]: value }));
	};

	const clearSession = () => {
		setToken("");
		setEmail("");
		updateStatus("已退出登录");
	};

	const extractPayload = () => {
		const summary = form.summarySceneDescription.trim();
		if (!summary) {
			throw new Error("场景概要不能为空");
		}

		const payload: Record<string, string> = {
			summarySceneDescription: summary,
		};

		Object.entries(form).forEach(([key, value]) => {
			if (key === "summarySceneDescription") return;
			const trimmed = value.trim();
			if (trimmed) {
				payload[key] = trimmed;
			}
		});

		return payload;
	};

	const addHistoryEntry = (summary: string, prompt: string) => {
		const entry: HistoryItem = {
			id: uid(),
			summary: summary || "未命名分镜",
			prompt,
			createdAt: Date.now(),
		};
		setHistory((prev) => [entry, ...prev].slice(0, 10));
	};

	const handleGenerate = async (event: React.FormEvent) => {
		event.preventDefault();
		if (!loggedIn) {
			updateStatus("请先登录", true);
			return;
		}

		let payload: Record<string, string>;
		try {
			payload = extractPayload();
		} catch (error) {
			updateStatus(error instanceof Error ? error.message : "填写内容有误", true);
			return;
		}

		updateStatus("生成中...");
		try {
			const resp = await fetch(
				new URL("/api/plugin/storyboard-prompt", apiBase).toString(),
				{
					method: "POST",
					headers: {
						"Content-Type": "application/json",
						Authorization: `Bearer ${token}`,
					},
					body: JSON.stringify(payload),
				},
			);

			if (!resp.ok) {
				const text = await resp.text();
				throw new Error(text || "生成失败");
			}

			const data = (await resp.json()) as { prompt: string; length?: number };
			setOutput(data.prompt || "");
			setLengthHint(`长度：${data.length ?? data.prompt?.length ?? 0} 字符`);
			updateStatus("生成完成，可以复制到即梦页面");
			addHistoryEntry(payload.summarySceneDescription, data.prompt || "");
		} catch (error) {
			console.error(error);
			updateStatus(
				error instanceof Error ? error.message : "生成失败，请稍后再试",
				true,
			);
		}
	};

	const handleCopyOutput = async () => {
		if (!output.trim()) {
			updateStatus("没有可复制的内容", true);
			return;
		}
		try {
			await navigator.clipboard.writeText(output.trim());
			updateStatus("已复制到剪贴板");
		} catch (error) {
			console.error(error);
			updateStatus("复制失败，请手动复制", true);
		}
	};

	const handleCopyHistory = async (item: HistoryItem) => {
		try {
			await navigator.clipboard.writeText(item.prompt);
			updateStatus("已复制历史记录的提示词");
		} catch (error) {
			console.error(error);
			updateStatus("复制失败，请手动复制", true);
		}
	};

	const clearHistory = () => {
		setHistory([]);
		updateStatus("已清空历史");
	};

	return (
		<div className="container">
			<header className="header">
				<div>
					<p className="eyebrow">Moricho · Storyboard Helper</p>
					<h1>分镜提示词生成</h1>
					<p className="subtitle">独立插件界面 · 深色 shadcn 风格</p>
				</div>
				<button className="ghost-button" type="button" onClick={clearSession}>
					退出
				</button>
			</header>

			<section className="card">
				<div className="section-heading">
					<h2>快速步骤</h2>
					<span className="chip">
						{loggedIn ? `已登录 ${email || "用户"}` : "未登录"}
					</span>
				</div>
				<ol className="steps">
					{steps.map((step, index) => (
						<li key={step.title}>
							<div className="step-dot">{index + 1}</div>
							<div>
								<p className="step-title">{step.title}</p>
								<p className="step-desc">{step.desc}</p>
							</div>
						</li>
					))}
				</ol>
			</section>

			<section className="card">
				<h2>服务配置</h2>
				<form
					id="config-form"
					onSubmit={(event) => event.preventDefault()}
					autoComplete="off"
				>
					<label className="field">
						<span>API 基地址</span>
						<input
							id="api-base"
							name="apiBase"
							type="url"
							placeholder="http://localhost:3000"
							required
							value={apiBase}
							onChange={handleBaseChange}
						/>
					</label>
					<p className="hint">使用 Next/服务端地址，默认 http://localhost:3000</p>
				</form>
			</section>

			<section className="card" id="login-section" style={{ display: loggedIn ? "none" : "block" }}>
				<h2>登录</h2>
				<form id="login-form" onSubmit={handleLogin}>
					<label className="field">
						<span>邮箱</span>
						<input
							id="email"
							name="email"
							type="email"
							autoComplete="email"
							required
							value={formLogin.email}
							onChange={handleLoginChange}
						/>
					</label>
					<label className="field">
						<span>密码</span>
						<input
							id="password"
							name="password"
							type="password"
							autoComplete="current-password"
							required
							value={formLogin.password}
							onChange={handleLoginChange}
						/>
					</label>
					<button className="primary" type="submit">
						登录
					</button>
				</form>
			</section>

			<section
				className="card"
				id="prompt-section"
				style={{ display: loggedIn ? "block" : "none" }}
			>
				<div className="section-heading">
					<h2>生成分镜提示词</h2>
					<span className="chip chip-success" id="session-chip">
						{loggedIn ? `会话已连接 · ${email || "用户"}` : "未登录"}
					</span>
				</div>
				<form id="prompt-form" onSubmit={handleGenerate}>
					<label className="field">
						<span>场景概要 *</span>
						<textarea
							name="summarySceneDescription"
							required
							placeholder="简要描述场景环境、氛围"
							value={form.summarySceneDescription}
							onChange={handleInput}
						/>
					</label>

					<label className="field">
						<span>画面细节</span>
						<textarea
							name="detailSceneDescription"
							placeholder="人物动作、情绪、事件"
							value={form.detailSceneDescription}
							onChange={handleInput}
						/>
					</label>

					<label className="field">
						<span>镜头/构图</span>
						<input
							type="text"
							name="detailCameraAngle"
							placeholder="如：中景，平视，三分法构图"
							value={form.detailCameraAngle}
							onChange={handleInput}
						/>
					</label>

					<label className="field">
						<span>人物描述</span>
						<textarea
							name="characterDescription"
							placeholder="角色稳定特征，外观、穿着"
							value={form.characterDescription}
							onChange={handleInput}
						/>
					</label>

					<label className="field">
						<span>物品/道具</span>
						<textarea
							name="detailItemsDescription"
							placeholder="画面中出现的关键物品特征"
							value={form.detailItemsDescription}
							onChange={handleInput}
						/>
					</label>

					<div className="grid">
						<label className="field">
							<span>风格名称</span>
							<input
								type="text"
								name="styleName"
								placeholder="如：水彩童话、手绘卡通"
								value={form.styleName}
								onChange={handleInput}
							/>
						</label>
						<label className="field">
							<span>风格描述</span>
							<input
								type="text"
								name="styleDescription"
								placeholder="色调、材质、光影"
								value={form.styleDescription}
								onChange={handleInput}
							/>
						</label>
						<label className="field">
							<span>风格关键词</span>
							<input
								type="text"
								name="styleKeywords"
								placeholder="soft light, watercolor, clean edges"
								value={form.styleKeywords}
								onChange={handleInput}
							/>
						</label>
					</div>

					<button className="primary" type="submit">
						生成提示词
					</button>
				</form>

				<div className="output">
					<div className="output-header">
						<h3>生成结果</h3>
						<button id="copy-button" type="button" className="ghost-button" onClick={handleCopyOutput}>
							复制
						</button>
					</div>
					<textarea id="prompt-output" readOnly value={output} />
					<p className="hint" id="length-hint">
						{lengthHint}
					</p>
				</div>
			</section>

			<section className="card">
				<div className="section-heading">
					<h2>历史记录</h2>
					<button id="clear-history" className="ghost-button" type="button" onClick={clearHistory}>
						清空
					</button>
				</div>
				<div id="history-list" className="history-list">
					{history.length === 0 ? (
						<p className="hint">暂无历史，生成后会自动保存最近 10 条</p>
					) : (
						history.map((item) => (
							<div className="history-card" key={item.id}>
								<div className="history-meta">
									<p className="history-title">{item.summary}</p>
									<span>
										{new Date(item.createdAt).toLocaleString(undefined, {
											hour12: false,
										})}
									</span>
								</div>
								<p className="hint">
									{Math.min(item.prompt.length, 120)} 字符 · {item.prompt.length} 总长度
								</p>
								<div className="history-actions">
									<button
										className="ghost-button copy-history"
										type="button"
										onClick={() => handleCopyHistory(item)}
									>
										复制
									</button>
								</div>
							</div>
						))
					)}
				</div>
			</section>

			<p id="status" className={`status ${status?.isError ? "error" : ""}`}>
				{status?.message}
			</p>
		</div>
	);
}

const container = document.getElementById("root");
if (container) {
	const root = createRoot(container);
	root.render(<App />);
}
