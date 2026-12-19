/**
 * jsdom has no canvas; ECharts then measures text with its built-in estimate. Stubbing
 * `getContext` skips jsdom's "not implemented" log for every measurement. Returns a restore function.
 */
export function stubCanvasContext(): () => void {
  const proto = HTMLCanvasElement.prototype;
  const original = proto.getContext;
  proto.getContext = (() => null) as typeof proto.getContext;
  return () => {
    proto.getContext = original;
  };
}
