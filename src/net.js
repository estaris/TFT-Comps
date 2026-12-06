import { ProxyAgent, setGlobalDispatcher } from 'undici';

// Node's native fetch ignores HTTPS_PROXY, so route it through the proxy
// explicitly when one is configured.
export function useEnvProxy() {
  const proxyUrl = process.env.HTTPS_PROXY || process.env.https_proxy;
  if (proxyUrl) setGlobalDispatcher(new ProxyAgent(proxyUrl));
}
