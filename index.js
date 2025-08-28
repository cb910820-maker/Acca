// index.js
const express = require("express");
const crypto = require("crypto");
const NodeMediaServer = require("node-media-server");
const ffmpegPath = require("ffmpeg-static");

const app = express();
app.use(express.json());

// Map to store stream keys
const streamKeys = new Map();

// Endpoint to generate stream keys
app.post("/api/stream-keys", (req, res) => {
  const key = crypto.randomBytes(12).toString("hex");
  streamKeys.set(key, { user: "test-user", active: true });

  // Use the Railway TCP Proxy URL you will get after deployment
  // OBS will stream to this URL
  res.json({
    serverUrl: "rtmp://<YOUR_RAILWAY_TCP_PROXY>:<PORT>/live",
    streamKey: key,
  });
});

// Pre-publish hook to validate stream key
app.post("/hooks/on_pre_publish", (req, res) => {
  const key = req.query.key;
  const meta = streamKeys.get(key);
  if (!meta || !meta.active) return res.status(403).end();
  return res.status(200).end();
});

// Express server using Railway dynamic port
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`API running on port ${PORT}`));

// NodeMediaServer config
const config = {
  rtmp: {
    port: 1935, // Internal RTMP port for TCP Proxy
    chunk_size: 60000,
    gop_cache: true,
  },
  http: {
    port: PORT, // HLS served on Railway public port
    allow_origin: "*",
  },
  trans: {
    ffmpeg: ffmpegPath,
    tasks: [
      {
        app: "live",
        hls: true,
        hlsFlags: "[hls_time=2:hls_list_size=5:hls_flags=delete_segments]",
        hlsFolder: "./hls",
      },
    ],
  },
};

// Start NodeMediaServer
const nms = new NodeMediaServer(config);
nms.run();
