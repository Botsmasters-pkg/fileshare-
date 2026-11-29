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

var index = parseInt((params || "0").trim());
var queue = Bot.getProperty("verify_queue_" + user.telegramid, []);
var ch = queue[index];

if (!ch) return;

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

function clearChannelJoined(chId, uId) {
  var rId = chId ? chId.toString() : "";
  var lId = rId.toLowerCase();
  var cId = lId.replace("@", "");
  var noPrefix = rId.replace(/^-100|^-/, "");
  var withPrefix = "-100" + noPrefix;

  Bot.setProperty("user_joined_" + rId + "_" + uId, false, "boolean");
  Bot.setProperty("user_joined_" + lId + "_" + uId, false, "boolean");
  Bot.setProperty("user_joined_@" + cId + "_" + uId, false, "boolean");
  Bot.setProperty("user_joined_" + cId + "_" + uId, false, "boolean");
  Bot.setProperty("user_joined_" + noPrefix + "_" + uId, false, "boolean");
  Bot.setProperty("user_joined_" + withPrefix + "_" + uId, false, "boolean");

  Bot.setProperty("join_req_" + rId + "_" + uId, false, "boolean");
  Bot.setProperty("join_req_" + lId + "_" + uId, false, "boolean");
  Bot.setProperty("join_req_@" + cId + "_" + uId, false, "boolean");
  Bot.setProperty("join_req_" + cId + "_" + uId, false, "boolean");
  Bot.setProperty("join_req_" + noPrefix + "_" + uId, false, "boolean");
  Bot.setProperty("join_req_" + withPrefix + "_" + uId, false, "boolean");
}

function isChannelJoinedOrPending(chObj, uId) {
  var qRawId = chObj.id ? chObj.id.toString() : "";
  var qLower = qRawId.toLowerCase();
  var qClean = qLower.replace("@", "");
  var noPrefix = qRawId.replace(/^-100|^-/, "");
  var withPrefix = "-100" + noPrefix;

  return Bot.getProperty("user_joined_" + qRawId + "_" + uId) ||
         Bot.getProperty("user_joined_" + qLower + "_" + uId) ||
         Bot.getProperty("user_joined_@" + qClean + "_" + uId) ||
         Bot.getProperty("user_joined_" + qClean + "_" + uId) ||
         Bot.getProperty("user_joined_" + noPrefix + "_" + uId) ||
         Bot.getProperty("user_joined_" + withPrefix + "_" + uId) ||
         Bot.getProperty("join_req_" + qRawId + "_" + uId) ||
         Bot.getProperty("join_req_" + qLower + "_" + uId) ||
         Bot.getProperty("join_req_@" + qClean + "_" + uId) ||
         Bot.getProperty("join_req_" + qClean + "_" + uId) ||
         Bot.getProperty("join_req_" + noPrefix + "_" + uId) ||
         Bot.getProperty("join_req_" + withPrefix + "_" + uId);
}

var status = (options && options.result && options.result.status) ? options.result.status : "";
var isMember = (status === "member" || status === "administrator" || status === "creator" || (status === "restricted" && options.result.is_member));
var hasReq = hasJoinRequest(ch.id, user.telegramid);

var isVerified = false;

// 1. Already a full member:
if (isMember) {
  isVerified = true;
  markChannelJoined(ch.id, user.telegramid);
}
// 2. Pending Join Request: VERIFIED! (No admin approval required)
else if (hasReq && status !== "kicked") {
  isVerified = true;
  markChannelJoined(ch.id, user.telegramid);
}
// 3. Not a member and no pending join request:
else {
  isVerified = false;
  clearChannelJoined(ch.id, user.telegramid);
}

var checkParam = Bot.getProperty("verify_param_" + user.telegramid, "none");
var targetChatId = (typeof chat !== "undefined" && chat && chat.chatid) ? chat.chatid : user.telegramid;

// If user is NOT verified (neither member nor pending join request): STOP!
if (!isVerified) {
  Bot.setProperty("live_verified_" + user.telegramid, 0, "integer");
  if (checkParam && checkParam !== "none") {
    Bot.setProperty("pending_file_" + user.telegramid, checkParam, "string");
  }

  // Find all remaining unjoined/unrequested channels
  var unjoinedList = [];
  for (var k = 0; k < queue.length; k++) {
    var qCh = queue[k];
    var qVerified = (k < index) ? true : isChannelJoinedOrPending(qCh, user.telegramid);
    if (!qVerified || k === index) {
      unjoinedList.push(qCh);
    }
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

  var titleMsg = "⚠️ <b>Channel Membership Incomplete</b>\n<code>———————————————————————</code>\n\n" +
    "You have not joined (or have left) the required channel" + (unjoinedList.length > 1 ? "s" : "") + " below.\n\n" +
    "👉 Please click <b>JOIN</b> below to join, then click <b>I Have Joined - Check Membership</b> to unlock your file:";

  Api.sendMessage({
    chat_id: targetChatId,
    text: titleMsg,
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: grid }
  });
  return;
}

// Channel verified! Check next channel if any remaining
var nextIndex = index + 1;

// Skip channels with pending join requests (they are already verified!)
while (nextIndex < queue.length && hasJoinRequest(queue[nextIndex].id, user.telegramid)) {
  markChannelJoined(queue[nextIndex].id, user.telegramid);
  nextIndex++;
}

if (nextIndex < queue.length) {
  // Break execution chain every 2 API checks to avoid "Too many sub commands"
  if (nextIndex % 2 === 0) {
    Bot.run({
      command: "/checkJoinResume " + nextIndex,
      run_after: 1
    });
    return;
  }

  var nextChannel = queue[nextIndex];
  Api.getChatMember({
    chat_id: nextChannel.id,
    user_id: user.telegramid,
    on_result: "/onCheckJoin " + nextIndex,
    on_error: "/onCheckJoin " + nextIndex
  });
  return;
}

// 🟢 ALL CHANNELS VERIFIED LIVE!
for (var q = 0; q < queue.length; q++) {
  markChannelJoined(queue[q].id, user.telegramid);
}

// Issue 60-second one-time live verification token for file delivery
Bot.setProperty("live_verified_" + user.telegramid, Date.now(), "integer");

var effectiveParam = (checkParam && checkParam !== "none") ? checkParam : Bot.getProperty("pending_file_" + user.telegramid, "");
if (effectiveParam && effectiveParam !== "none") {
  Bot.setProperty("pending_file_" + user.telegramid, "", "string");
  Api.sendMessage({
    chat_id: targetChatId,
    text: "🟢 <b>Membership Verified!</b>\n<code>———————————————————————</code>\n\nDelivering your requested file now...",
    parse_mode: "HTML"
  });
  if (effectiveParam.indexOf("batch_") === 0) {
    Bot.runCommand("/downloadBatch " + effectiveParam);
  } else {
    Bot.runCommand("/downloadDirect " + effectiveParam);
  }
} else {
  Api.sendMessage({
    chat_id: targetChatId,
    text: "🟢 <b>All Channels Verified Successfully!</b>\n<code>———————————————————————</code>\n\nYou now have full access to download files.",
    parse_mode: "HTML"
  });
  Bot.runCommand("/showMenu");
}
