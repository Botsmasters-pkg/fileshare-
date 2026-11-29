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

if (request.data) {
  try {
    Api.deleteMessage({
      chat_id: request.message.chat.id,
      message_id: request.message.message_id
    });
  } catch (e) {}
}

var checkParam = (params && params.trim() !== "" && params.trim() !== "none") ? params.trim() : "";
if (!checkParam) {
  checkParam = Bot.getProperty("pending_file_" + user.telegramid, "none");
}
if (!checkParam) checkParam = "none";

function markChannelJoined(chId, uId) {
  var rId = chId ? chId.toString() : "";
  var lId = rId.toLowerCase();
  var cId = lId.replace("@", "");
  Bot.setProperty("user_joined_" + rId + "_" + uId, true, "boolean");
  Bot.setProperty("user_joined_" + lId + "_" + uId, true, "boolean");
  Bot.setProperty("user_joined_@" + cId + "_" + uId, true, "boolean");
  Bot.setProperty("user_joined_" + cId + "_" + uId, true, "boolean");
}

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

// Filter channels: join request channels are considered verified immediately upon checking
var channelsToCheck = [];
for (var c = 0; c < activeChannels.length; c++) {
  var channel = activeChannels[c];
  if (channel.type === "request") {
    var rId = channel.id ? channel.id.toString() : "";
    var lId = rId.toLowerCase();
    var cId = lId.replace("@", "");
    Bot.setProperty("join_req_" + rId + "_" + user.telegramid, true, "boolean");
    Bot.setProperty("join_req_" + lId + "_" + user.telegramid, true, "boolean");
    Bot.setProperty("join_req_@" + cId + "_" + user.telegramid, true, "boolean");
    Bot.setProperty("join_req_" + cId + "_" + user.telegramid, true, "boolean");
    markChannelJoined(channel.id, user.telegramid);
  } else {
    channelsToCheck.push(channel);
  }
}

// If all channels are satisfied, verify and deliver file immediately!
if (channelsToCheck.length === 0) {
  for (var a = 0; a < activeChannels.length; a++) {
    markChannelJoined(activeChannels[a].id, user.telegramid);
  }

  var successMsg = "🟢 <b>All Channels Verified Successfully!</b>\n" +
    "<code>———————————————————————</code>\n\n" +
    "Delivering your requested file now...";

  Api.sendMessage({
    chat_id: (typeof chat !== "undefined" && chat && chat.chatid) ? chat.chatid : (typeof user !== "undefined" && user && user.telegramid ? user.telegramid : null),
    text: successMsg,
    parse_mode: "HTML"
  });

  var effectiveParam = (checkParam && checkParam !== "none") ? checkParam : Bot.getProperty("pending_file_" + user.telegramid, "");
  if (effectiveParam && effectiveParam !== "none") {
    Bot.setProperty("pending_file_" + user.telegramid, "", "string");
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

// Store queue and unjoined list for remaining channels
Bot.setProperty("verify_queue_" + user.telegramid, channelsToCheck, "json");
Bot.setProperty("verify_unjoined_" + user.telegramid, [], "json");

// Check first channel directly via Api.getChatMember
var firstChannel = channelsToCheck[0];
Api.getChatMember({
  chat_id: firstChannel.id,
  user_id: user.telegramid,
  on_result: "/onCheckJoin 0 " + checkParam,
  on_error: "/onCheckJoin 0 " + checkParam
});
