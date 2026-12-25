
const { parentPort } = require("node:worker_threads");
const { SMTCMonitor } = require("@coooookies/windows-smtc-monitor");

let monitor;

function sendSessions() {
  if (!monitor || !parentPort) return;

  try {
    const sessions = monitor.sessions.map((session) => ({
      sourceAppId: session.sourceAppId,
      media: {
        title: session.media?.title || "",
        artist: session.media?.artist || "",
        albumTitle: session.media?.albumTitle || "",
        thumbnail: session.media?.thumbnail
          ? session.media.thumbnail.toString("base64")
          : null
      },
      playback: session.playback,
      timeline: session.timeline
    }));

    parentPort.postMessage({
      type: "sessions",
      sessions
    });
  } catch (error) {
    parentPort.postMessage({
      type: "error",
      message: error.message
    });
  }
}

try {
  monitor = new SMTCMonitor();

  const events = [
    "session-media-changed",
    "session-playback-changed",
    "session-added",
    "session-removed",
    "current-session-changed"
  ];

  events.forEach((event) => {
    monitor.on(event, sendSessions);
  });

  sendSessions();
} catch (error) {
  parentPort.postMessage({
    type: "error",
    message: error.message
  });
}

parentPort.on("message", (message) => {
  if (message === "stop" && monitor) {
    monitor.destroy();
    monitor = null;
  }
});
