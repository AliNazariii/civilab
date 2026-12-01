import { compareWorld } from "../engine/experiments.js";
self.onmessage = ({ data }) => {
  try {
    self.postMessage({
      result: compareWorld(data.world, data.preset, data.days),
    });
  } catch (e) {
    self.postMessage({ error: e.message });
  }
};
