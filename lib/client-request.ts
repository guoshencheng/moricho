import axios, { type AxiosInstance } from 'axios'


const client: AxiosInstance = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

export default client;