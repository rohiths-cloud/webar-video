// MindAR 1.2.5 stops between frames. Let any in-flight worker request finish
// before restarting its loop or releasing the controller's GPU resources.
export function createMindarTracker(video, buffer, targetIndex, onPose) {
  const engine = globalThis._tfengine;
  let processingFrame = false;
  let active = false;
  let closed = false;
  let resumeFrame = 0;
  let cleanupTimer;
  let released = false;

  const controller = new window.MINDAR.IMAGE.Controller({
    inputWidth: video.videoWidth,
    inputHeight: video.videoHeight,
    maxTrack: 1,
    onUpdate(update) {
      if (update.type === 'processDone') {
        processingFrame = false;
        if (closed) release();
        else schedule();
      } else if (active && controller.processingVideo && update.targetIndex === targetIndex) {
        onPose(update.worldMatrix);
      }
    },
  });
  const loader = controller.inputLoader;
  const loadInput = loader.loadInput.bind(loader);
  loader.loadInput = (input) => {
    const tensor = loadInput(input);
    processingFrame = controller.processingVideo;
    return tensor;
  };

  function release() {
    if (released) return;
    released = true;
    clearTimeout(cleanupTimer);
    controller.dispose();
    // The pinned controller's dispose() closes the worker but leaves its cached tensors.
    const tracker = controller.tracker;
    const detectorCaches = controller.cropDetector.detector.tensorCaches;
    const tensors = [
      ...(tracker?.featurePointsListT ?? []),
      ...(tracker?.imagePixelsListT ?? []),
      ...(tracker?.imagePropertiesListT ?? []),
      ...Object.values(detectorCaches).flatMap(Object.values),
    ];
    tensors.forEach((tensor) => tensor.dispose());
    const pixelHandle = loader.tempPixelHandle;
    engine?.backend?.disposeData(pixelHandle.dataId);
    loader.context.canvas.width = 0;
    loader.context.canvas.height = 0;
  }

  function schedule() {
    if (!active || processingFrame || controller.processingVideo || resumeFrame) return;
    // Give the stopped loop its next animation frame before toggling its running flag.
    resumeFrame = requestAnimationFrame(() => {
      resumeFrame = requestAnimationFrame(() => {
        resumeFrame = 0;
        if (active) controller.processVideo(video);
      });
    });
  }

  function suspend() {
    active = false;
    cancelAnimationFrame(resumeFrame);
    resumeFrame = 0;
    controller.stopProcessVideo();
  }

  function dispose() {
    if (closed) return;
    closed = true;
    suspend();
    if (processingFrame) cleanupTimer = setTimeout(release, 1500);
    else release();
  }

  try {
    controller.addImageTargetsFromBuffer(buffer);
    controller.interestedTargetIndex = targetIndex;
    // A scope also releases temporary detector tensors created during GPU warm-up.
    engine?.startScope();
    try {
      controller.dummyRun(video);
    } finally {
      engine?.endScope();
    }
  } catch (error) {
    dispose();
    throw error;
  }

  return {
    projection: controller.getProjectionMatrix(),
    suspend,
    resume() {
      if (closed) return;
      active = true;
      schedule();
    },
    dispose,
  };
}
