/*CMD
  command: /checkJoinResume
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

function hasJoinRequest(chId, uId) {
  var rId = chId ? chId.toString() : "";
  var lId = rId.toLowerCase();
  var cId = lId.replace("@", "");
  var noPrefix = rId.replace(/^-100|^-/, "");
  var withPrefix = "-100" + noPrefix;

  return Bot.getProperty("join_req_" + rId + "_" + uId) ||
         Bot.getProperty("join_req_" + lId + "_" + uId) ||
         Bot.getProperty("join_req_@" + cId + "_" + uId) ||
         Bot.getProperty("join_req_" + cId + "_" + uId) ||
         Bot.getProperty("join_req_" + noPrefix + "_" + uId) ||
         Bot.getProperty("join_req_" + withPrefix + "_" + uId);
}

function markChannelJoined(chId, uId) {
  var rId = chId ? chId.toString() : "";
  var lId = rId.toLowerCase();
  var cId = lId.replace("@", "");
  var noPrefix = rId.replace(/^-100|^-/, "");
  var withPrefix = "-100" + noPrefix;

  Bot.setProperty("user_joined_" + rId + "_" + uId, true, "boolean");
  Bot.setProperty("user_joined_" + lId + "_" + uId, true, "boolean");
  Bot.setProperty("user_joined_@" + cId + "_" + uId, true, "boolean");
  Bot.setProperty("user_joined_" + cId + "_" + uId, true, "boolean");
  Bot.setProperty("user_joined_" + noPrefix + "_" + uId, true, "boolean");
  Bot.setProperty("user_joined_" + withPrefix + "_" + uId, true, "boolean");
}

var parts = (params || "").split(" ");
var nextIndex = parseInt(parts[0] || "0");

var queue = Bot.getProperty("verify_queue_" + user.telegramid, []);

// Skip any channels with pending join requests
while (nextIndex < queue.length && hasJoinRequest(queue[nextIndex].id, user.telegramid)) {
  markChannelJoined(queue[nextIndex].id, user.telegramid);
  nextIndex++;
}

if (nextIndex < queue.length) {
  var nextChannel = queue[nextIndex];
  Api.getChatMember({
    chat_id: nextChannel.id,
    user_id: user.telegramid,
    on_result: "/onCheckJoin " + nextIndex,
    on_error: "/onCheckJoin " + nextIndex
  });
} else {
  // All channels verified!
  for (var q = 0; q < queue.length; q++) {
    markChannelJoined(queue[q].id, user.telegramid);
  }

  Bot.setProperty("live_verified_" + user.telegramid, "verified", "string");
  var checkParam = Bot.getProperty("verify_param_" + user.telegramid, "none");
  var effectiveParam = (checkParam && checkParam !== "none") ? checkParam : Bot.getProperty("pending_file_" + user.telegramid, "");
  var targetChatId = (typeof chat !== "undefined" && chat && chat.chatid) ? chat.chatid : user.telegramid;
  if (effectiveParam && effectiveParam !== "none") {
    Bot.setProperty("pending_file_" + user.telegramid, "", "string");
    Api.sendMessage({
      chat_id: targetChatId,
      text: "🟢 <b>Membership Verified!</b>\n<code>———————————————————————</code>\n\nDelivering your requested file now...",
      parse_mode: "HTML"
    });
    if (effectiveParam.indexOf("batch_") === 0) {
      Bot.runCommand("/downloadBatch " + effectiveParam, { verified: true });
    } else {
      Bot.runCommand("/downloadDirect " + effectiveParam, { verified: true });
    }
  } else {
    Api.sendMessage({
      chat_id: targetChatId,
      text: "🟢 <b>All Channels Verified Successfully!</b>\n<code>———————————————————————</code>\n\nYou now have full access to download files.",
      parse_mode: "HTML"
    });
    Bot.runCommand("/showMenu");
  }
}
