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

if (request && request.data) {
  try {
    Api.deleteMessage({
      chat_id: request.message.chat.id,
      message_id: request.message.message_id
    });
  } catch (e) {}
}

if (request && request.id) {
  try {
    Api.answerCallbackQuery({
      callback_query_id: request.id
    });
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
    } else {
      activeChannels.push(ch);
    }
  }
}
Bot.setProperty("forceChannels", forceChannels, "json");

// If no active force channels, deliver file or show menu immediately
if (activeChannels.length === 0) {
  var effectiveParam = (checkParam && checkParam !== "none") ? checkParam : Bot.getProperty("pending_file_" + user.telegramid, "");
  if (effectiveParam && effectiveParam !== "none") {
    Bot.setProperty("pending_file_" + user.telegramid, "", "string");
    Bot.setProperty("live_verified_" + user.telegramid, Date.now(), "integer");
    if (effectiveParam.indexOf("batch_") === 0) {
      Bot.runCommand("/downloadBatch " + effectiveParam);
    } else {
      Bot.runCommand("/downloadDirect " + effectiveParam);
    }
  } else {
    Bot.runCommand("/showMenu");
  }
  return;
}

// Queue all active channels into verify queue
Bot.setProperty("verify_queue_" + user.telegramid, activeChannels, "json");
Bot.setProperty("verify_param_" + user.telegramid, checkParam, "string");

// Check first channel live
var firstChannel = activeChannels[0];
Api.getChatMember({
  chat_id: firstChannel.id,
  user_id: user.telegramid,
  on_result: "/onCheckJoin 0",
  on_error: "/onCheckJoin 0"
});
