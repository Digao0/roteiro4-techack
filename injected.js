(function () {
  const notify = (kind) => {
    window.postMessage({ type: "pm_fingerprint", kind }, "*");
  };

  const notifySuspicious = (payload) => {
    window.postMessage({ type: "pm_suspicious_script", payload }, "*");
  };

  const originalToDataURL = HTMLCanvasElement.prototype.toDataURL;
  HTMLCanvasElement.prototype.toDataURL = function () {
    notify("canvas");
    return originalToDataURL.apply(this, arguments);
  };

  const originalGetImageData = CanvasRenderingContext2D.prototype.getImageData;
  CanvasRenderingContext2D.prototype.getImageData = function () {
    notify("canvas");
    return originalGetImageData.apply(this, arguments);
  };

  const originalGetParameter = WebGLRenderingContext.prototype.getParameter;
  WebGLRenderingContext.prototype.getParameter = function () {
    notify("webgl");
    return originalGetParameter.apply(this, arguments);
  };

  if (window.WebGL2RenderingContext) {
    const originalGetParameter2 = WebGL2RenderingContext.prototype.getParameter;
    WebGL2RenderingContext.prototype.getParameter = function () {
      notify("webgl");
      return originalGetParameter2.apply(this, arguments);
    };
  }

  const originalCreateOscillator = AudioContext.prototype.createOscillator;
  AudioContext.prototype.createOscillator = function () {
    notify("audio");
    return originalCreateOscillator.apply(this, arguments);
  };

  const originalCreateDynamics = AudioContext.prototype.createDynamicsCompressor;
  AudioContext.prototype.createDynamicsCompressor = function () {
    notify("audio");
    return originalCreateDynamics.apply(this, arguments);
  };

  const originalEval = window.eval;
  window.eval = function () {
    notifySuspicious({ type: "eval", url: location.href });
    return originalEval.apply(this, arguments);
  };

  const OriginalFunction = window.Function;
  window.Function = function () {
    notifySuspicious({ type: "Function", url: location.href });
    return OriginalFunction.apply(this, arguments);
  };

  const originalAssign = window.location.assign.bind(window.location);
  window.location.assign = function (url) {
    notifySuspicious({ type: "location.assign", url });
    return originalAssign(url);
  };

  const originalReplace = window.location.replace.bind(window.location);
  window.location.replace = function (url) {
    notifySuspicious({ type: "location.replace", url });
    return originalReplace(url);
  };

  const originalPushState = history.pushState.bind(history);
  history.pushState = function () {
    notifySuspicious({ type: "history.pushState", url: location.href });
    return originalPushState.apply(history, arguments);
  };

  const originalReplaceState = history.replaceState.bind(history);
  history.replaceState = function () {
    notifySuspicious({ type: "history.replaceState", url: location.href });
    return originalReplaceState.apply(history, arguments);
  };
})();
