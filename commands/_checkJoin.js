/*CMD
  command: /checkJoin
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

if (request && request.id) {
  try {
    Api.answerCallbackQuery({ callback_query_id: request.id, text: "Checking membership..." });
  } catch (e) {}
}

if (request && request.data && request.message) {
  try {
    Api.deleteMessage({ chat_id: request.message.chat.id, message_id: request.message.message_id });
  } catch (e) {}
}

var rawParams = (params && params.trim() !== "") ? params.trim() : "";
var checkParam = rawParams.replace(/^auto\s*/i, "").trim();
if (!checkParam || checkParam === "none") {
  checkParam = Bot.getProperty("pending_file_" + user.telegramid, "none") || "none";
}

var forceChannels = Bot.getProperty("forceChannels", []);
var now = Date.now();
var activeChannels = [];
var seenIds = {};
var channelsModified = false;

for (var i = 0; i < forceChannels.length; i++) {
  var ch = forceChannels[i];
  if (!ch || ch.enabled === false) continue;
  var chKey = (ch.id || "").toString().toLowerCase().trim();
  if (!chKey || chKey.indexOf("/fc") !== -1 || (ch.link && ch.link.indexOf("/fc") !== -1)) continue;
  if (seenIds[chKey]) continue;
  seenIds[chKey] = true;

  if (!ch.expired) {
    if (ch.expiryTime > 0 && now >= ch.expiryTime) {
      ch.expired = true;
      channelsModified = true;
    } else {
      activeChannels.push({
        id: ch.id,
        name: ch.name || ch.id,
        type: ch.type || "public",
        link: ch.link || ""
      });
    }
  }
}
if (channelsModified) {
  try { Bot.setProperty("forceChannels", forceChannels, "json"); } catch (e) {}
}

function hasJoinRequest(chObj, uId) {
  if (chObj.type === "public") return false;
  var rId = chObj.id ? chObj.id.toString() : "";
  var noPrefix = rId.replace(/^-100|^-/, "");
  return !!(Bot.getProperty("join_req_" + rId + "_" + uId) ||
            Bot.getProperty("join_req_" + noPrefix + "_" + uId) ||
            Bot.getProperty("join_req_" + rId.toLowerCase() + "_" + uId));
}

var channelsToVerify = [];
for (var a = 0; a < activeChannels.length; a++) {
  if (!hasJoinRequest(activeChannels[a], user.telegramid)) {
    channelsToVerify.push(activeChannels[a]);
  }
}

if (channelsToVerify.length === 0) {
  var effectiveParam = (checkParam && checkParam !== "none") ? checkParam : Bot.getProperty("pending_file_" + user.telegramid, "");
  if (effectiveParam && effectiveParam !== "none") {
    Bot.setProperty("pending_file_" + user.telegramid, "", "string");
    Bot.runCommand("/downloadDirect " + effectiveParam, { verified: true });
  } else {
    Api.sendMessage({
      chat_id: user.telegramid,
      text: "🟢 <b>All Channels Verified Successfully!</b>\n<code>———————————————————————</code>\n\nYou now have full access to download files.",
      parse_mode: "HTML"
    });
    Bot.runCommand("/showMenu");
  }
  return;
}

try {
  Api.sendChatAction({ chat_id: user.telegramid, action: (checkParam && checkParam !== "none") ? "upload_document" : "typing" });
} catch (e) {}

// Chunked Parallel Force Join Waves (max 3 parallel calls per wave -> guaranteed <= 5 subcommands total!)
var waveEnd = Math.min(3, channelsToVerify.length);
var runId = Date.now().toString(36) + "_" + Math.floor(Math.random() * 100000);
Bot.setProperty("v_meta_" + user.telegramid, {
  runId: runId,
  count: channelsToVerify.length,
  waveEnd: waveEnd,
  param: checkParam,
  queue: channelsToVerify
}, "json");

for (var idx = 0; idx < waveEnd; idx++) {
  Api.getChatMember({
    chat_id: channelsToVerify[idx].id,
    user_id: user.telegramid,
    on_result: "/onCheckJoin " + runId + " " + idx,
    on_error: "/onCheckJoin " + runId + " " + idx
  });
}
