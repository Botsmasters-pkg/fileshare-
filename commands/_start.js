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

if (!user) return;

var rawStartParam = (params && params.trim() !== "" && params.trim() !== "none") ? params.trim() : "";

// Fast Bot username cache without unnecessary DB writes
if (bot && bot.name && !Bot.getProperty("bot_username")) {
  Bot.setProperty("bot_username", bot.name, "string");
}

// High-speed user tracking (skip redundant userInfo DB reads when returning user opens a file link)
var isUserRecorded = Bot.getProperty("user_seen_" + user.telegramid);
if (!isUserRecorded || !rawStartParam) {
  var uFirst = user.first_name || "";
  var uLast = user.last_name || "";
  var uFull = (uFirst + (uLast ? (" " + uLast) : "")).trim() || "User";
  var uHandle = user.username ? ("@" + user.username) : "";

  if (!isUserRecorded) {
    try {
      Bot.setProperty("user_seen_" + user.telegramid, true, "boolean");
      var allUsers = Bot.getProperty("allBotUsers", []);
      if (!Array.isArray(allUsers)) { allUsers = []; }
      if (allUsers.indexOf(user.telegramid) === -1) {
        allUsers.push(user.telegramid);
        if (allUsers.length > 2000) { allUsers = allUsers.slice(-2000); }
        Bot.setProperty("allBotUsers", allUsers, "json");
        Bot.setProperty("total_users_count", (Bot.getProperty("total_users_count", 0) || 0) + 1, "integer");
      }
    } catch (e) {}
  }

  try {
    var existingInfo = Bot.getProperty("userInfo_" + user.telegramid);
    if (!existingInfo || existingInfo.first_name !== uFirst || existingInfo.username !== uHandle || existingInfo.status !== "active") {
      Bot.setProperty("userInfo_" + user.telegramid, {
        id: user.telegramid,
        first_name: uFirst,
        last_name: uLast,
        full_name: uFull,
        username: uHandle,
        status: "active",
        joined_at: (existingInfo && existingInfo.joined_at) ? existingInfo.joined_at : new Date().toISOString()
      }, "json");
    }
  } catch (e) {}
}

var isAdmin = (user.telegramid == 8710308658 || user.telegramid == "8710308658") || user.is_admin || (user.telegramid == Bot.getProperty("admin_id"));

// Fast Admin path
if (isAdmin) {
  if (rawStartParam) {
    Bot.runCommand("/downloadDirect " + rawStartParam, { verified: true });
  } else {
    Bot.runCommand("/showMenu");
  }
  return;
}

// Non-Admin: Check Force Channels Active list (skip DB write unless expiry changed)
var forceChannels = Bot.getProperty("forceChannels", []);
if (!Array.isArray(forceChannels) || forceChannels.length === 0) {
  if (rawStartParam) {
    Bot.runCommand("/downloadDirect " + rawStartParam, { verified: true });
  } else {
    Bot.runCommand("/showMenu");
  }
  return;
}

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

// No active Force Join channels -> deliver instantly!
if (activeChannels.length === 0) {
  if (rawStartParam) {
    Bot.runCommand("/downloadDirect " + rawStartParam, { verified: true });
  } else {
    Bot.runCommand("/showMenu");
  }
  return;
}

// Fast join request check (0 DB reads for public channels, max 2-3 reads for private/request channels)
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

// All channels satisfied via valid pending join requests -> deliver instantly!
if (channelsToVerify.length === 0) {
  if (rawStartParam) {
    Bot.runCommand("/downloadDirect " + rawStartParam, { verified: true });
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

// Show immediate typing feedback while checking Telegram membership live
try {
  Api.sendChatAction({ chat_id: user.telegramid, action: rawStartParam ? "upload_document" : "typing" });
} catch (e) {}

// Prepare minimal queue & invalidate previous live verification only if set
if (Bot.getProperty("live_verified_" + user.telegramid)) {
  Bot.setProperty("live_verified_" + user.telegramid, "", "string");
}
if (Bot.getProperty("verify_missing_" + user.telegramid, []).length > 0) {
  Bot.setProperty("verify_missing_" + user.telegramid, [], "json");
}
Bot.setProperty("pending_file_" + user.telegramid, rawStartParam || "", "string");
Bot.setProperty("verify_queue_" + user.telegramid, channelsToVerify, "json");
Bot.setProperty("verify_param_" + user.telegramid, rawStartParam || "none", "string");

// Check first channel live
Api.getChatMember({
  chat_id: channelsToVerify[0].id,
  user_id: user.telegramid,
  on_result: "/onCheckJoin 0",
  on_error: "/onCheckJoin 0"
});
