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
var isAuto = false;
var checkParam = "none";

if (rawParams.indexOf("auto ") === 0) {
  isAuto = true;
  checkParam = rawParams.substring(5).trim() || "none";
} else if (rawParams === "auto") {
  isAuto = true;
  checkParam = "none";
} else if (rawParams) {
  checkParam = rawParams;
}

if (!checkParam || checkParam === "none") {
  checkParam = Bot.getProperty("pending_file_" + user.telegramid, "none") || "none";
}

Bot.setProperty("verify_mode_" + user.telegramid, isAuto ? "auto" : "manual", "string");

var forceChannels = Bot.getProperty("forceChannels", []);
var now = Date.now();
var activeChannels = [];

for (var i = 0; i < forceChannels.length; i++) {
  var ch = forceChannels[i];
  if (ch.enabled === false) continue;
  if (!ch.id || ch.id.indexOf("/fc") !== -1 || (ch.link && ch.link.indexOf("/fc") !== -1)) continue;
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

// Queue all active channels to verify live via Api.getChatMember
Bot.setProperty("verify_queue_" + user.telegramid, activeChannels, "json");
Bot.setProperty("verify_unjoined_" + user.telegramid, [], "json");

var firstChannel = activeChannels[0];
Api.getChatMember({
  chat_id: firstChannel.id,
  user_id: user.telegramid,
  on_result: "/onCheckJoin 0 " + checkParam,
  on_error: "/onCheckJoin 0 " + checkParam
});
