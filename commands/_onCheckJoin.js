/*CMD
  command: /onCheckJoin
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

var parts = (params || "").split(" ");
var index = parseInt(parts[0] || "0");
var sessionId = parseInt(parts[1] || "0");

var currentSession = Bot.getProperty("verify_session_" + user.telegramid, 0);
if (!currentSession || sessionId !== currentSession) {
  // Stale callback from an old verification attempt: ignore
  return;
}

var channels = Bot.getProperty("verify_channels_" + user.telegramid, []);
var total = Bot.getProperty("verify_total_" + user.telegramid, 0);
var ch = channels[index];

if (!ch || total <= 0) return;

function markChannelJoined(chId, uId) {
  var rId = chId ? chId.toString() : "";
  var lId = rId.toLowerCase();
  var cId = lId.replace("@", "");
  Bot.setProperty("user_joined_" + rId + "_" + uId, true, "boolean");
  Bot.setProperty("user_joined_" + lId + "_" + uId, true, "boolean");
  Bot.setProperty("user_joined_@" + cId + "_" + uId, true, "boolean");
  Bot.setProperty("user_joined_" + cId + "_" + uId, true, "boolean");
}

function clearChannelJoined(chId, uId) {
  var rId = chId ? chId.toString() : "";
  var lId = rId.toLowerCase();
  var cId = lId.replace("@", "");
  Bot.setProperty("user_joined_" + rId + "_" + uId, false, "boolean");
  Bot.setProperty("user_joined_" + lId + "_" + uId, false, "boolean");
  Bot.setProperty("user_joined_@" + cId + "_" + uId, false, "boolean");
  Bot.setProperty("user_joined_" + cId + "_" + uId, false, "boolean");
  Bot.setProperty("join_req_" + rId + "_" + uId, false, "boolean");
  Bot.setProperty("join_req_" + lId + "_" + uId, false, "boolean");
  Bot.setProperty("join_req_@" + cId + "_" + uId, false, "boolean");
  Bot.setProperty("join_req_" + cId + "_" + uId, false, "boolean");
}

var status = (options && options.result && options.result.status) ? options.result.status : "";
var isMember = (status === "member" || status === "administrator" || status === "creator" || (status === "restricted" && options.result.is_member));

if (ch.type === "request") {
  var rId = ch.id ? ch.id.toString() : "";
  var hasReq = Bot.getProperty("join_req_" + rId + "_" + user.telegramid);
  if (isMember) {
    markChannelJoined(ch.id, user.telegramid);
    Bot.setProperty("v_res_" + sessionId + "_" + index + "_" + user.telegramid, "joined", "string");
  } else if (hasReq && status !== "kicked") {
    markChannelJoined(ch.id, user.telegramid);
    Bot.setProperty("v_res_" + sessionId + "_" + index + "_" + user.telegramid, "joined", "string");
  } else {
    clearChannelJoined(ch.id, user.telegramid);
    Bot.setProperty("v_res_" + sessionId + "_" + index + "_" + user.telegramid, "unjoined", "string");
  }
} else {
  if (isMember) {
    markChannelJoined(ch.id, user.telegramid);
    Bot.setProperty("v_res_" + sessionId + "_" + index + "_" + user.telegramid, "joined", "string");
  } else {
    clearChannelJoined(ch.id, user.telegramid);
    Bot.setProperty("v_res_" + sessionId + "_" + index + "_" + user.telegramid, "unjoined", "string");
  }
}

// Check how many channels have responded so far
var respondedCount = 0;
var unjoinedList = [];

for (var k = 0; k < total; k++) {
  var res = Bot.getProperty("v_res_" + sessionId + "_" + k + "_" + user.telegramid);
  if (res) {
    respondedCount++;
    if (res === "unjoined") {
      unjoinedList.push(channels[k]);
    }
  }
}

// If still waiting for some channel callbacks, wait for remaining ones
if (respondedCount < total) {
  return;
}

// All channels responded! Use mutex flag so only the final callback executes the delivery/alert logic
var alreadyHandled = Bot.getProperty("v_handled_" + sessionId + "_" + user.telegramid, false);
if (alreadyHandled) {
  return;
}
Bot.setProperty("v_handled_" + sessionId + "_" + user.telegramid, true, "boolean");
Bot.setProperty("verify_session_" + user.telegramid, 0, "integer");

// Clean up temporary session properties
for (var d = 0; d < total; d++) {
  Bot.setProperty("v_res_" + sessionId + "_" + d + "_" + user.telegramid, null);
}

var checkParam = Bot.getProperty("verify_param_" + user.telegramid, "none");
var mode = Bot.getProperty("verify_mode_" + user.telegramid, "manual");

if (unjoinedList.length === 0) {
  // 🟢 ALL CHANNELS VERIFIED LIVE!
  for (var q = 0; q < channels.length; q++) {
    markChannelJoined(channels[q].id, user.telegramid);
  }

  // Issue 60-second one-time live verification token for file delivery
  Bot.setProperty("live_verified_" + user.telegramid, Date.now(), "integer");

  var effectiveParam = (checkParam && checkParam !== "none") ? checkParam : Bot.getProperty("pending_file_" + user.telegramid, "");
  if (effectiveParam && effectiveParam !== "none") {
    Bot.setProperty("pending_file_" + user.telegramid, "", "string");
    Api.sendMessage({
      chat_id: (typeof chat !== "undefined" && chat && chat.chatid) ? chat.chatid : user.telegramid,
      text: "🟢 <b>Membership Verified!</b>\n<code>———————————————————————</code>\n\nDelivering your requested file now...",
      parse_mode: "HTML"
    });
    if (effectiveParam.indexOf("batch_") === 0) {
      Bot.runCommand("/downloadBatch " + effectiveParam);
    } else {
      Bot.runCommand("/downloadDirect " + effectiveParam);
    }
  } else {
    if (mode === "manual") {
      Api.sendMessage({
        chat_id: (typeof chat !== "undefined" && chat && chat.chatid) ? chat.chatid : user.telegramid,
        text: "🟢 <b>All Channels Verified Successfully!</b>\n<code>———————————————————————</code>\n\nYou now have full access to download files.",
        parse_mode: "HTML"
      });
    }
    Bot.runCommand("/showMenu");
  }
} else {
  // 🔴 MISSING OR LEFT CHANNELS: revoke token and block file delivery!
  Bot.setProperty("live_verified_" + user.telegramid, 0, "integer");
  if (checkParam && checkParam !== "none") {
    Bot.setProperty("pending_file_" + user.telegramid, checkParam, "string");
  }

  var targetChatId = (typeof chat !== "undefined" && chat && chat.chatid) ? chat.chatid : user.telegramid;
  var titleMsg = "";
  if (mode === "manual") {
    titleMsg = "⚠️ <b>Channel Membership Incomplete</b>\n<code>———————————————————————</code>\n\n" +
      "You have not joined (or have left) the required channel" + (unjoinedList.length > 1 ? "s" : "") + " below.\n\n" +
      "👉 Please click <b>JOIN</b> below to join, then click <b>I Have Joined - Check Membership</b> to unlock your file:";
  } else {
    titleMsg = "📢 <b>Join Required Channel" + (unjoinedList.length > 1 ? "s" : "") + "</b>\n<code>———————————————————————</code>\n\n" +
      "You must join our mandatory channel" + (unjoinedList.length > 1 ? "s" : "") + " before you can access this file.\n\n" +
      "👉 Click <b>JOIN</b> below to join, then click <b>I Have Joined - Check Membership</b> to get your file immediately:";
  }

  var grid = [];
  var row = [];

  for (var i = 0; i < unjoinedList.length; i++) {
    var uCh = unjoinedList[i];
    var uLink = uCh.link || ("https://t.me/" + uCh.id.replace("@", ""));
    if (uLink.indexOf("http") !== 0) {
      uLink = "https://t.me/" + uLink.replace("@", "");
    }

    row.push({
      text: "JOIN",
      url: uLink,
      style: "primary"
    });

    if (row.length === 2) {
      grid.push(row);
      row = [];
    }
  }
  if (row.length > 0) {
    grid.push(row);
  }

  grid.push([
    { text: "🔄 I Have Joined - Check Membership", callback_data: "/checkJoin " + checkParam, style: "primary" }
  ]);

  Api.sendMessage({
    chat_id: targetChatId,
    text: titleMsg,
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: grid }
  });
}
