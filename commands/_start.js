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

// Check Force Channels Auto-Expiry and Active list
var forceChannels = Bot.getProperty("forceChannels", []);
var now = Date.now();
var activeChannels = [];

for (var i = 0; i < forceChannels.length; i++) {
  var ch = forceChannels[i];
  if (ch.enabled === false) continue;
  if (!ch.id || ch.id.indexOf("/fc") !== -1 || (ch.link && ch.link.indexOf("/fc") !== -1)) continue;
  if (!ch.expired) {
    if (ch.expiryTime > 0 && now >= ch.expiryTime) {
      ch.expired = true; // Auto-expired!
    } else {
      activeChannels.push(ch);
    }
  }
}
Bot.setProperty("forceChannels", forceChannels, "json");

// If not admin and active channels exist -> MUST verify live via Telegram API!
if (activeChannels.length > 0 && !isAdmin) {
  var checkParam = rawStartParam || Bot.getProperty("pending_file_" + user.telegramid, "none");
  if (!checkParam) checkParam = "none";
  Bot.runCommand("/checkJoin auto " + checkParam);
  return;
}

// User is admin or no force channels are active! If file parameter present, deliver directly:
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
