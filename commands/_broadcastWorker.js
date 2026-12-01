/*CMD
  command: /broadcastWorker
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

var job = Bot.getProperty("broadcast_job_" + user.telegramid);
if (!job || !Array.isArray(job.users)) return;

function escapeHtml(str) {
  if (!str) return "";
  return str.toString()
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function isBlockedError(err) {
  var s = err ? (err.message || err.toString() || "").toLowerCase() : "";
  return (s.indexOf("blocked") !== -1 || s.indexOf("deactivated") !== -1 || s.indexOf("chat not found") !== -1 || s.indexOf("403") !== -1 || s.indexOf("initiated") !== -1);
}

function markUserBlocked(uid) {
  try {
    var uInfo = Bot.getProperty("userInfo_" + uid, { id: uid });
    if (uInfo && typeof uInfo === "object") {
      uInfo.status = "blocked";
      Bot.setProperty("userInfo_" + uid, uInfo, "json");
    }
  } catch (e) {}
}

var payload = job.payload;
var header = "📢 <b>Admin Announcement</b>\n<code>———————————————————————</code>\n\n";
var batchLimit = 25;
var endIdx = Math.min(job.index + batchLimit, job.users.length);

for (var i = job.index; i < endIdx; i++) {
  var targetUid = job.users[i];
  try {
    var capText = payload.caption ? (header + escapeHtml(payload.caption)) : "📢 <b>Admin Announcement</b>";
    if (payload.type === "photo") {
      Api.sendPhoto({ chat_id: targetUid, photo: payload.fileId, caption: capText, parse_mode: "HTML" });
    } else if (payload.type === "video") {
      Api.sendVideo({ chat_id: targetUid, video: payload.fileId, caption: capText, parse_mode: "HTML" });
    } else if (payload.type === "document") {
      Api.sendDocument({ chat_id: targetUid, document: payload.fileId, caption: capText, parse_mode: "HTML" });
    } else if (payload.type === "audio") {
      Api.sendAudio({ chat_id: targetUid, audio: payload.fileId, caption: capText, parse_mode: "HTML" });
    } else if (payload.type === "voice") {
      Api.sendVoice({ chat_id: targetUid, voice: payload.fileId, caption: capText, parse_mode: "HTML" });
    } else {
      Api.sendMessage({ chat_id: targetUid, text: header + escapeHtml(payload.text), parse_mode: "HTML" });
    }
    job.sent++;
  } catch (err) {
    if (isBlockedError(err)) {
      job.blocked++;
      markUserBlocked(targetUid);
    } else {
      job.failed++;
    }
  }
}

job.index = endIdx;

if (job.index < job.users.length) {
  Bot.setProperty("broadcast_job_" + user.telegramid, job, "json");
  Bot.run({
    command: "/broadcastWorker",
    run_after: 1
  });
  return;
}

// Completed!
Bot.setProperty("broadcast_job_" + user.telegramid, null);

var totalBroadcasts = (Bot.getProperty("total_broadcasts_count", 0) || 0) + 1;
Bot.setProperty("total_broadcasts_count", totalBroadcasts, "integer");

var bHistory = Bot.getProperty("broadcastHistory", []);
if (!Array.isArray(bHistory)) bHistory = [];
bHistory.unshift({
  id: totalBroadcasts,
  type: payload.type,
  preview: (payload.text || payload.caption || payload.type).slice(0, 60),
  total: job.users.length,
  sent: job.sent,
  blocked: job.blocked,
  failed: job.failed,
  status: "Completed",
  timestamp: new Date().toISOString()
});
if (bHistory.length > 30) bHistory = bHistory.slice(0, 30);
Bot.setProperty("broadcastHistory", bHistory, "json");

var reportMsg = "✅ <b>Broadcast Report</b>\n" +
  "<code>———————————————————————</code>\n\n" +
  "• <b>Total Users:</b> <b>" + job.users.length + "</b>\n" +
  "• <b>Successfully Sent:</b> <b>" + job.sent + "</b>\n" +
  "• <b>Blocked Users:</b> <b>" + job.blocked + "</b>\n" +
  "• <b>Failed:</b> <b>" + job.failed + "</b>\n" +
  "• <b>Completion Status:</b> 🟢 <b>Completed</b>";

Api.sendMessage({
  chat_id: job.adminId,
  text: reportMsg,
  parse_mode: "HTML",
  reply_markup: {
    inline_keyboard: [
      [{ text: "⬅️ Back to Admin Panel", callback_data: "/admin", style: "primary" }]
    ]
  }
});
