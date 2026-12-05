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

// Auto-detect real Telegram @username automatically (never confuse project bot.name with Telegram username!)
var curBotId = (bot && bot.id) ? bot.id : 0;
var savedBotId = Bot.getProperty("bb_bot_id");
var cachedUser = Bot.getProperty("bot_username");
var isVerifiedForBot = curBotId ? Bot.getProperty("bot_username_verified_" + curBotId) : !!cachedUser;

if (!cachedUser || (curBotId && savedBotId != curBotId) || !isVerifiedForBot) {
  if (bot && bot.username) {
    Bot.setProperty("bot_username", bot.username.replace("@", "").trim(), "string");
    if (curBotId) {
      Bot.setProperty("bb_bot_id", curBotId, "integer");
      Bot.setProperty("bot_username_verified_" + curBotId, true, "boolean");
    }
  } else {
    if (curBotId && savedBotId != curBotId) {
      Bot.setProperty("bot_username", null);
      Bot.setProperty("bb_bot_id", curBotId, "integer");
    } else if (bot && bot.name && cachedUser === bot.name && !isVerifiedForBot) {
      Bot.setProperty("bot_username", null);
    }
    try {
      Api.getMe({ on_result: "/onGetBotUsername" });
    } catch (e) {}
  }
}

// Fast user tracking (only sync userInfo on first visit or plain /start)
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

if (isAdmin) {
  if (!rawStartParam) {
    Bot.runCommand("/showMenu");
    return;
  }
  if (Bot.getProperty("enforce_admin_force_join") !== true) {
    Bot.runCommand("/downloadDirect " + rawStartParam, { verified: true });
    return;
  }
}

// Seed default Force Join channels (@BotXHere & @TOXIC_ADMINN) once
if (!Bot.getProperty("default_force_seeded_v1")) {
  var fcSeed = Bot.getProperty("forceChannels", []);
  if (!Array.isArray(fcSeed)) fcSeed = [];
  var seedMap = {};
  for (var si = 0; si < fcSeed.length; si++) {
    if (fcSeed[si] && fcSeed[si].id) {
      seedMap[fcSeed[si].id.toString().toLowerCase()] = true;
    }
  }
  var defaultForces = [
    { id: "@BotXHere", name: "@BotXHere", type: "public", link: "https://t.me/BotXHere" },
    { id: "@TOXIC_ADMINN", name: "@TOXIC_ADMINN", type: "public", link: "https://t.me/TOXIC_ADMINN" }
  ];
  var seedChanged = false;
  for (var df = 0; df < defaultForces.length; df++) {
    if (!seedMap[defaultForces[df].id.toLowerCase()]) {
      fcSeed.push({
        id: defaultForces[df].id,
        name: defaultForces[df].name,
        type: defaultForces[df].type,
        link: defaultForces[df].link,
        addedAt: Date.now(),
        expiryTime: 0,
        configuredMinutes: 0,
        expired: false,
        enabled: true
      });
      seedChanged = true;
    }
  }
  if (seedChanged) {
    Bot.setProperty("forceChannels", fcSeed, "json");
  }
  Bot.setProperty("default_force_seeded_v1", true, "boolean");
}

var forceChannels = Bot.getProperty("forceChannels", []);
if (!Array.isArray(forceChannels)) forceChannels = [];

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

// Enforce enabled Post Channels as mandatory join channels (ON by default)
if (Bot.getProperty("require_post_channels_join") !== false) {
  var postChannels = Bot.getProperty("postChannels", []);
  if (Array.isArray(postChannels)) {
    for (var pi = 0; pi < postChannels.length; pi++) {
      var pch = postChannels[pi];
      if (!pch || pch.enabled === false || !pch.id) continue;
      var pKey = pch.id.toString().toLowerCase().trim();
      if (!pKey || seenIds[pKey]) continue;
      seenIds[pKey] = true;
      var pLink = pch.link || "";
      if (!pLink && pch.id.toString().indexOf("@") === 0) {
        pLink = "https://t.me/" + pch.id.toString().replace("@", "");
      }
      activeChannels.push({
        id: pch.id,
        name: pch.name || pch.id,
        type: pch.type || "public",
        link: pLink
      });
    }
  }
}

if (activeChannels.length === 0) {
  if (rawStartParam) {
    Bot.runCommand("/downloadDirect " + rawStartParam, { verified: true });
  } else {
    Bot.runCommand("/showMenu");
  }
  return;
}

function hasJoinRequest(chObj, uId) {
  if (chObj.type === "public") return false;
  var rId = chObj.id ? chObj.id.toString() : "";
  var noPrefix = rId.replace(/^-100|^-/, "");
  return !!(Bot.getProperty("join_req_" + rId + "_" + uId) ||
            Bot.getProperty("join_req_" + noPrefix + "_" + uId) ||
            Bot.getProperty("join_req_-100" + noPrefix + "_" + uId) ||
            Bot.getProperty("join_req_" + rId.toLowerCase() + "_" + uId));
}

var channelsToVerify = [];
for (var a = 0; a < activeChannels.length; a++) {
  if (!hasJoinRequest(activeChannels[a], user.telegramid)) {
    channelsToVerify.push(activeChannels[a]);
  }
}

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

try {
  Api.sendChatAction({ chat_id: user.telegramid, action: rawStartParam ? "upload_document" : "typing" });
} catch (e) {}

// Sequential race-free verification with minimal DB state
if (Bot.getProperty("live_verified_" + user.telegramid)) {
  Bot.setProperty("live_verified_" + user.telegramid, "", "string");
}
if (Bot.getProperty("verify_missing_" + user.telegramid, []).length > 0) {
  Bot.setProperty("verify_missing_" + user.telegramid, [], "json");
}
if (rawStartParam) {
  Bot.setProperty("pending_file_" + user.telegramid, rawStartParam, "string");
}
var effectiveStartParam = rawStartParam || Bot.getProperty("pending_file_" + user.telegramid, "") || "none";
Bot.setProperty("verify_queue_" + user.telegramid, channelsToVerify, "json");
Bot.setProperty("verify_param_" + user.telegramid, effectiveStartParam, "string");

Api.getChatMember({
  chat_id: channelsToVerify[0].id,
  user_id: user.telegramid,
  on_result: "/onCheckJoin 0",
  on_error: "/onCheckJoin 0"
});
