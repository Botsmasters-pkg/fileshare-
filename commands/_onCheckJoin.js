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
var targetChatId = user.telegramid;

var missingList = Bot.getProperty("verify_missing_" + user.telegramid, []);
if (!Array.isArray(missingList)) { missingList = []; }

// If this channel failed live verification, record ONLY this channel as missing and continue checking remaining channels
if (!isVerified) {
  Bot.setProperty("live_verified_" + user.telegramid, "", "string");
  if (checkParam && checkParam !== "none") {
    Bot.setProperty("pending_file_" + user.telegramid, checkParam, "string");
  }
  var alreadyAdded = false;
  for (var mIdx = 0; mIdx < missingList.length; mIdx++) {
    if (missingList[mIdx] && missingList[mIdx].id === ch.id) {
      alreadyAdded = true;
      break;
    }
  }
  if (!alreadyAdded) {
    missingList.push(ch);
    Bot.setProperty("verify_missing_" + user.telegramid, missingList, "json");
  }
}

// Move to next channel if any remaining
var nextIndex = index + 1;

// Skip channels with pending join requests (they are already verified!)
while (nextIndex < queue.length && hasJoinRequest(queue[nextIndex].id, user.telegramid)) {
  markChannelJoined(queue[nextIndex].id, user.telegramid);
  nextIndex++;
}

if (nextIndex < queue.length) {
  // Break execution chain every 2 API checks with run_after: 1 to guarantee max subcommand depth <= 4
  if (nextIndex >= 2 && nextIndex % 2 === 0) {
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

// All enabled channels have now been checked live!
if (missingList.length > 0) {
  Bot.setProperty("live_verified_" + user.telegramid, "", "string");
  if (checkParam && checkParam !== "none") {
    Bot.setProperty("pending_file_" + user.telegramid, checkParam, "string");
  }

  var grid = [];
  var row = [];

  for (var i = 0; i < missingList.length; i++) {
    var uCh = missingList[i];
    var uLink = uCh.link || ("https://t.me/" + uCh.id.replace("@", ""));
    if (uLink.indexOf("http") !== 0) {
      uLink = "https://t.me/" + uLink.replace("@", "");
    }

    row.push({
      text: "📢 JOIN" + (uCh.name && uCh.name !== uCh.id ? (" " + uCh.name.slice(0, 12)) : (" #" + (i + 1))),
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
    "You must join the missing channel" + (missingList.length > 1 ? "s" : "") + " below to unlock your file.\n\n" +
    "👉 Click <b>JOIN</b> for each channel below, then click <b>I Have Joined - Check Membership</b>:";

  Api.sendMessage({
    chat_id: targetChatId,
    text: titleMsg,
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: grid }
  });
  return;
}

// 🟢 ALL CHANNELS VERIFIED LIVE!
for (var q = 0; q < queue.length; q++) {
  markChannelJoined(queue[q].id, user.telegramid);
}

// Issue one-time live verification token for file delivery
Bot.setProperty("live_verified_" + user.telegramid, "verified", "string");

var effectiveParam = (checkParam && checkParam !== "none") ? checkParam : Bot.getProperty("pending_file_" + user.telegramid, "");
if (effectiveParam && effectiveParam !== "none") {
  Bot.setProperty("pending_file_" + user.telegramid, "", "string");
  Bot.runCommand("/downloadDirect " + effectiveParam, { verified: true });
} else {
  Api.sendMessage({
    chat_id: targetChatId,
    text: "🟢 <b>All Channels Verified Successfully!</b>\n<code>———————————————————————</code>\n\nYou now have full access to download files.",
    parse_mode: "HTML"
  });
  Bot.runCommand("/showMenu");
}
