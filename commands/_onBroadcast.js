/*CMD
  command: /onBroadcast
  help: 
  need_reply: false
  auto_retry_time: 
  folder: 
  answer: 
  keyboard: 
  aliases: 
  group: 
CMD*/

if (!user) return;

var isAdmin = (user.telegramid == 8805712913 || user.telegramid == "8805712913") || (user.telegramid == Bot.getProperty("admin_id")) || user.is_admin;
if (!isAdmin) return;

function escapeHtml(str) {
  if (!str) return "";
  return str.toString()
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

var reqMsg = (request && request.message) ? request.message : request;
var bText = "";
if (params && params.trim() !== "") {
  bText = params.trim();
} else if (reqMsg && reqMsg.text) {
  bText = reqMsg.text.trim();
} else {
  bText = Bot.getProperty("temp_last_text_" + user.telegramid, "");
}
bText = bText.replace(/^\/onBroadcast\s*/i, "").trim();

if (bText === "❌ Cancel" || bText === "/cancel" || bText.toLowerCase() === "cancel") {
  Bot.setProperty("admin_state_" + user.telegramid, "", "string");
  Bot.setProperty("temp_last_text_" + user.telegramid, "", "string");
  Bot.runCommand("/admin");
  return;
}

var allUsers = Bot.getProperty("allBotUsers", []);
if (!Array.isArray(allUsers) || allUsers.length === 0) {
  Bot.setProperty("admin_state_" + user.telegramid, "", "string");
  Bot.setProperty("temp_last_text_" + user.telegramid, "", "string");
  Api.sendMessage({ chat_id: user.telegramid, text: "⚠️ No users found in database to broadcast." });
  return;
}

// Determine broadcast payload type & media ID
var payload = {
  type: "text",
  fileId: "",
  caption: "",
  text: ""
};

if (reqMsg && reqMsg.photo && reqMsg.photo.length > 0) {
  payload.type = "photo";
  payload.fileId = reqMsg.photo[reqMsg.photo.length - 1].file_id;
  payload.caption = reqMsg.caption || "";
} else if (reqMsg && reqMsg.video) {
  payload.type = "video";
  payload.fileId = reqMsg.video.file_id;
  payload.caption = reqMsg.caption || "";
} else if (reqMsg && reqMsg.document) {
  payload.type = "document";
  payload.fileId = reqMsg.document.file_id;
  payload.caption = reqMsg.caption || "";
} else if (reqMsg && reqMsg.audio) {
  payload.type = "audio";
  payload.fileId = reqMsg.audio.file_id;
  payload.caption = reqMsg.caption || "";
} else if (reqMsg && reqMsg.voice) {
  payload.type = "voice";
  payload.fileId = reqMsg.voice.file_id;
  payload.caption = reqMsg.caption || "";
} else if (bText && bText.indexOf("/onBroadcast") === -1) {
  payload.type = "text";
  payload.text = bText;
} else {
  Api.sendMessage({ chat_id: user.telegramid, text: "⚠️ Please send Text, Photo, Video, Document, or Audio to broadcast." });
  return;
}

Bot.setProperty("admin_state_" + user.telegramid, "", "string");
Bot.setProperty("temp_last_text_" + user.telegramid, "", "string");

var job = {
  adminId: user.telegramid,
  payload: payload,
  users: allUsers,
  index: 0,
  sent: 0,
  blocked: 0,
  failed: 0,
  startedAt: new Date().toISOString()
};

Bot.setProperty("broadcast_job_" + user.telegramid, job, "json");

if (allUsers.length > 25) {
  Api.sendMessage({
    chat_id: user.telegramid,
    text: "📢 <b>Broadcast Started...</b>\n<code>———————————————————————</code>\n\nSending to <b>" + allUsers.length + "</b> users in batches. You will receive the completion report automatically.",
    parse_mode: "HTML"
  });
}

Bot.runCommand("/broadcastWorker");
