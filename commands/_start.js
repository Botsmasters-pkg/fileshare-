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

// Auto-detect Bot's own Telegram username dynamically from Telegram API
var currentBotId = (bot && bot.id) ? bot.id : 0;
var savedBotId = Bot.getProperty("bb_bot_id");
var currentCachedUser = Bot.getProperty("bot_username");

// If cloned bot instance or parent username is stuck in a clone:
if (currentBotId && (currentBotId != 1793554159 || savedBotId !== currentBotId)) {
  if (currentCachedUser === "toxicfighterobot" || savedBotId !== currentBotId) {
    Bot.setProperty("bb_bot_id", currentBotId, "integer");
    Bot.setProperty("bot_username", null);
    Bot.setProperty("bot_id", null);
    Bot.setProperty("bot_first_name", null);
  }
}

// Query Telegram API for Bot Username only if not already cached
if (!currentCachedUser || currentCachedUser === "null") {
  Api.getMe({
    on_result: "/onGetBotUsername"
  });
}

// Save user to allBotUsers safely capped
var allUsers = Bot.getProperty("allBotUsers", []);
if (!Array.isArray(allUsers)) { allUsers = []; }
if (allUsers.indexOf(user.telegramid) === -1) {
  allUsers.push(user.telegramid);
  if (allUsers.length > 500) {
    allUsers = allUsers.slice(-500);
  }
  try {
    Bot.setProperty("allBotUsers", allUsers, "json");
  } catch (e) { }
  var totalUsers = (Bot.getProperty("total_users_count", 0) || 0) + 1;
  Bot.setProperty("total_users_count", totalUsers, "integer");
}

// Full Name & Username Auto-Detection
var uFirst = user.first_name || "";
var uLast = user.last_name || "";
var uFull = (uFirst + (uLast ? (" " + uLast) : "")).trim() || "User";
var uHandle = user.username ? ("@" + user.username) : "";

// Save comprehensive user info
try {
  Bot.setProperty("userInfo_" + user.telegramid, {
    id: user.telegramid,
    first_name: uFirst,
    last_name: uLast,
    full_name: uFull,
    username: uHandle,
    joined_at: new Date().toISOString()
  }, "json");
} catch (e) { }

var isAdmin = (user.telegramid == 8710308658 || user.telegramid == "8710308658") || (user.telegramid == Bot.getProperty("admin_id")) || user.is_admin;

var rawStartParam = (params && params.trim() !== "" && params.trim() !== "none") ? params.trim() : "";
if (rawStartParam) {
  Bot.setProperty("pending_file_" + user.telegramid, rawStartParam, "string");
}

// Check Force Channels Auto-Expiry and Active list (deduplicated)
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

// Check user's channel membership status
var allJoined = true;
var unverifiedChannels = [];

if (activeChannels.length > 0 && !isAdmin) {
  for (var k = 0; k < activeChannels.length; k++) {
    var ach = activeChannels[k];
    var isJoined = isChannelJoinedOrPending(ach, user.telegramid);

    if (!isJoined) {
      allJoined = false;
      unverifiedChannels.push(ach);
    }
  }
}

// If user is missing from any mandatory channel: show JOIN buttons directly (0 sub-commands!)
if (activeChannels.length > 0 && !allJoined && !isAdmin) {
  var checkParam = rawStartParam || Bot.getProperty("pending_file_" + user.telegramid, "none");
  if (!checkParam) checkParam = "none";

  var grid = [];
  var currentRow = [];

  for (var j = 0; j < unverifiedChannels.length; j++) {
    var link = unverifiedChannels[j].link || ("https://t.me/" + unverifiedChannels[j].id.replace("@", ""));
    if (link.indexOf("http") !== 0) {
      link = "https://t.me/" + link.replace("@", "");
    }
    currentRow.push({
      text: "JOIN",
      url: link,
      style: "primary"
    });

    if (currentRow.length === 2) {
      grid.push(currentRow);
      currentRow = [];
    }
  }
  if (currentRow.length > 0) {
    grid.push(currentRow);
  }

  grid.push([
    { text: "🔄 I Have Joined - Check Membership", callback_data: "/checkJoin " + checkParam, style: "primary" }
  ]);

  var alertMsg = "📢 <b>Join Required Channel" + (unverifiedChannels.length > 1 ? "s" : "") + "</b>\n<code>———————————————————————</code>\n\n" +
    "You must join our mandatory channel" + (unverifiedChannels.length > 1 ? "s" : "") + " before you can access this file.\n\n" +
    "👉 Click <b>JOIN</b> above to join, then click <b>I Have Joined - Check Membership</b> below to get your file immediately:";

  Api.sendMessage({
    chat_id: (typeof chat !== "undefined" && chat && chat.chatid) ? chat.chatid : user.telegramid,
    text: alertMsg,
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: grid }
  });
  return;
}

// User is verified or admin! Deliver file directly with NO extra sub-command chains!
var effectiveParam = rawStartParam || Bot.getProperty("pending_file_" + user.telegramid, "");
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
