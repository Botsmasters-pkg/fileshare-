/*CMD
  command: /autoCheckJoin
  help: 
  need_reply: false
  auto_retry_time: 
  folder: 
  answer: 
  keyboard: 
  aliases: 
  group: 
CMD*/

var targetUid = (params || "").trim();
if (!targetUid) return;

var pendingFile = Bot.getProperty("pending_file_" + targetUid, "");
var pendingPrompt = Bot.getProperty("pending_prompt_msg_" + targetUid, "");
if ((!pendingFile || pendingFile === "none") && !pendingPrompt) return;
var effectiveParam = (pendingFile && pendingFile !== "none") ? pendingFile : "none";

var forceChannels = Bot.getProperty("forceChannels", []);
if (!Array.isArray(forceChannels)) forceChannels = [];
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

  if (!ch.expired && (ch.expiryTime <= 0 || now < ch.expiryTime)) {
    activeChannels.push({
      id: ch.id,
      name: ch.name || ch.id,
      type: ch.type || "public",
      link: ch.link || ""
    });
  }
}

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

function hasJoinReq(chObj, uId) {
  if (chObj.type !== "request") return false;
  var rId = chObj.id ? chObj.id.toString() : "";
  var noPrefix = rId.replace(/^-100|^-/, "");
  return !!(Bot.getProperty("join_req_" + rId + "_" + uId) ||
            Bot.getProperty("join_req_" + noPrefix + "_" + uId) ||
            Bot.getProperty("join_req_-100" + noPrefix + "_" + uId) ||
            Bot.getProperty("join_req_" + rId.toLowerCase() + "_" + uId));
}

var channelsToVerify = [];
for (var a = 0; a < activeChannels.length; a++) {
  if (!hasJoinReq(activeChannels[a], targetUid)) {
    channelsToVerify.push(activeChannels[a]);
  }
}

if (channelsToVerify.length === 0) {
  Bot.runCommand("/autoDeliver " + targetUid + " " + effectiveParam);
  return;
}

Bot.setProperty("auto_missing_" + targetUid, [], "json");
Bot.setProperty("auto_queue_" + targetUid, channelsToVerify, "json");
Bot.setProperty("auto_param_" + targetUid, effectiveParam, "string");

Api.getChatMember({
  chat_id: channelsToVerify[0].id,
  user_id: targetUid,
  on_result: "/autoOnCheckJoin " + targetUid + " 0",
  on_error: "/autoOnCheckJoin " + targetUid + " 0"
});
