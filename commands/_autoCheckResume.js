/*CMD
  command: /autoCheckResume
  help: 
  need_reply: false
  auto_retry_time: 
  folder: 
  answer: 
  keyboard: 
  aliases: 
  group: 
CMD*/

var parts = (params || "").trim().split(/\s+/);
var targetUid = parts[0] || "";
var nextIndex = parseInt(parts[1] || "0");
if (!targetUid) return;

var queue = Bot.getProperty("auto_queue_" + targetUid, []);

function hasJoinReq(chObj, uId) {
  if (chObj.type !== "request") return false;
  var rId = chObj.id ? chObj.id.toString() : "";
  var noPrefix = rId.replace(/^-100|^-/, "");
  return !!(Bot.getProperty("join_req_" + rId + "_" + uId) ||
            Bot.getProperty("join_req_" + noPrefix + "_" + uId) ||
            Bot.getProperty("join_req_-100" + noPrefix + "_" + uId) ||
            Bot.getProperty("join_req_" + rId.toLowerCase() + "_" + uId));
}

while (nextIndex < queue.length && hasJoinReq(queue[nextIndex], targetUid)) {
  nextIndex++;
}

if (nextIndex < queue.length) {
  Api.getChatMember({
    chat_id: queue[nextIndex].id,
    user_id: targetUid,
    on_result: "/autoOnCheckJoin " + targetUid + " " + nextIndex,
    on_error: "/autoOnCheckJoin " + targetUid + " " + nextIndex
  });
  return;
}

var missingList = Bot.getProperty("auto_missing_" + targetUid, []);
if (!Array.isArray(missingList)) missingList = [];
var fileParam = Bot.getProperty("auto_param_" + targetUid, "") || Bot.getProperty("pending_file_" + targetUid, "");

if (missingList.length === 0 && fileParam && fileParam !== "none") {
  Bot.runCommand("/autoDeliver " + targetUid + " " + fileParam);
}
