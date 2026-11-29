/*CMD
  command: /start
  help: 
  need_reply: false
  auto_retry_time: 
  folder: 
  answer: 
  keyboard: 
  aliases: 
  group: 
CMD*/

// Auto-detect Bot's own Telegram username dynamically without API calls on /start
var currentBotId = (bot && bot.id) ? bot.id : 0;
var savedBotId = Bot.getProperty("bb_bot_id");
var currentCachedUser = Bot.getProperty("bot_username");

if (currentBotId && (currentBotId != 1793554159 || savedBotId !== currentBotId)) {
  if (currentCachedUser === "toxicfighterobot" || savedBotId !== currentBotId) {
    Bot.setProperty("bb_bot_id", currentBotId, "integer");
    Bot.setProperty("bot_username", null);
    Bot.setProperty("bot_id", null);
    Bot.setProperty("bot_first_name", null);
    currentCachedUser = null;
  }
}

if (!currentCachedUser || currentCachedUser === "null") {
  if (bot && bot.name) {
    Bot.setProperty("bot_username", bot.name, "string");
  }
}

// High Concurrency User Tracking (avoids lock contention on shared arrays)
var isUserRecorded = Bot.getProperty("user_seen_" + user.telegramid);
if (!isUserRecorded) {
  try {
    Bot.setProperty("user_seen_" + user.telegramid, true, "boolean");
    var allUsers = Bot.getProperty("allBotUsers", []);
    if (!Array.isArray(allUsers)) { allUsers = []; }
    if (allUsers.indexOf(user.telegramid) === -1) {
      allUsers.push(user.telegramid);
      if (allUsers.length > 500) {
        allUsers = allUsers.slice(-500);
      }
      Bot.setProperty("allBotUsers", allUsers, "json");
      var totalUsers = (Bot.getProperty("total_users_count", 0) || 0) + 1;
      Bot.setProperty("total_users_count", totalUsers, "integer");
    }
  } catch (e) { }
}

// Full Name & Username Auto-Detection
var uFirst = user.first_name || "";
var uLast = user.last_name || "";
var uFull = (uFirst + (uLast ? (" " + uLast) : "")).trim() || "User";
var uHandle = user.username ? ("@" + user.username) : "";

// Save comprehensive user info only when new or updated
var existingInfo = Bot.getProperty("userInfo_" + user.telegramid);
if (!existingInfo || existingInfo.first_name !== uFirst || existingInfo.username !== uHandle) {
  try {
    Bot.setProperty("userInfo_" + user.telegramid, {
      id: user.telegramid,
      first_name: uFirst,
      last_name: uLast,
      full_name: uFull,
      username: uHandle,
      joined_at: (existingInfo && existingInfo.joined_at) ? existingInfo.joined_at : new Date().toISOString()
    }, "json");
  } catch (e) { }
}

var isAdmin = (user.telegramid == 8710308658 || user.telegramid == "8710308658") || (user.telegramid == Bot.getProperty("admin_id")) || user.is_admin;

var rawStartParam = (params && params.trim() !== "" && params.trim() !== "none") ? params.trim() : "";
if (rawStartParam) {
  Bot.setProperty("pending_file_" + user.telegramid, rawStartParam, "string");
} else {
  Bot.setProperty("pending_file_" + user.telegramid, "", "string");
}

// Security: Invalidate any old live verification tokens on fresh /start
Bot.setProperty("live_verified_" + user.telegramid, "", "string");

// If Admin: always allow direct file delivery or menu
if (isAdmin) {
  if (rawStartParam) {
    Bot.setProperty("pending_file_" + user.telegramid, "", "string");
    Bot.setProperty("live_verified_" + user.telegramid, "verified", "string");
    if (rawStartParam.indexOf("batch_") === 0) {
      Bot.runCommand("/downloadBatch " + rawStartParam, { verified: true });
    } else {
      Bot.runCommand("/downloadDirect " + rawStartParam, { verified: true });
    }
  } else {
    Bot.runCommand("/showMenu");
  }
  return;
}

// Non-Admin: Check Force Channels Auto-Expiry and Active list (deduplicated)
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
      activeChannels.push(ch);
    }
  }
}
if (channelsModified) {
  try {
    Bot.setProperty("forceChannels", forceChannels, "json");
  } catch (e) {}
}

// If no active force channels: Deliver file directly or show menu
if (activeChannels.length === 0) {
  if (rawStartParam) {
    Bot.setProperty("pending_file_" + user.telegramid, "", "string");
    Bot.setProperty("live_verified_" + user.telegramid, "verified", "string");
    if (rawStartParam.indexOf("batch_") === 0) {
      Bot.runCommand("/downloadBatch " + rawStartParam, { verified: true });
    } else {
      Bot.runCommand("/downloadDirect " + rawStartParam, { verified: true });
    }
  } else {
    Bot.runCommand("/showMenu");
  }
  return;
}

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

// Separate channels: Valid pending Join Request = VERIFIED immediately!
var channelsToVerify = [];
for (var a = 0; a < activeChannels.length; a++) {
  var aCh = activeChannels[a];
  if (hasJoinRequest(aCh.id, user.telegramid)) {
    markChannelJoined(aCh.id, user.telegramid);
  } else {
    channelsToVerify.push(aCh);
  }
}

// If all channels are satisfied by valid join requests: deliver immediately!
if (channelsToVerify.length === 0) {
  for (var m = 0; m < activeChannels.length; m++) {
    markChannelJoined(activeChannels[m].id, user.telegramid);
  }

  Bot.setProperty("live_verified_" + user.telegramid, "verified", "string");

  if (rawStartParam) {
    Bot.setProperty("pending_file_" + user.telegramid, "", "string");
    Api.sendMessage({
      chat_id: (typeof chat !== "undefined" && chat && chat.chatid) ? chat.chatid : user.telegramid,
      text: "🟢 <b>Membership Verified!</b>\n<code>———————————————————————</code>\n\nDelivering your requested file now...",
      parse_mode: "HTML"
    });
    if (rawStartParam.indexOf("batch_") === 0) {
      Bot.runCommand("/downloadBatch " + rawStartParam, { verified: true });
    } else {
      Bot.runCommand("/downloadDirect " + rawStartParam, { verified: true });
    }
  } else {
    Api.sendMessage({
      chat_id: (typeof chat !== "undefined" && chat && chat.chatid) ? chat.chatid : user.telegramid,
      text: "🟢 <b>All Channels Verified Successfully!</b>\n<code>———————————————————————</code>\n\nYou now have full access to download files.",
      parse_mode: "HTML"
    });
    Bot.runCommand("/showMenu");
  }
  return;
}

// Live verification required for remaining channels!
Bot.setProperty("verify_queue_" + user.telegramid, channelsToVerify, "json");
Bot.setProperty("verify_param_" + user.telegramid, rawStartParam || "none", "string");

// Check first channel live via Telegram API
var firstChannel = channelsToVerify[0];
Api.getChatMember({
  chat_id: firstChannel.id,
  user_id: user.telegramid,
  on_result: "/onCheckJoin 0",
  on_error: "/onCheckJoin 0"
});
