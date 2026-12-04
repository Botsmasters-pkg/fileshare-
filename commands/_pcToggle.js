/*CMD
  command: /pcToggle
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

var isAdmin = (user.telegramid == 8805712913 || user.telegramid == "8805712913") || (user.telegramid == Bot.getProperty("admin_id")) || user.is_admin;
if (!isAdmin || !params) return;

var idx = parseInt(params.trim());
var postChannels = Bot.getProperty("postChannels", []);
if (!Array.isArray(postChannels) || !postChannels[idx]) {
  Bot.runCommand("/pcList");
  return;
}

postChannels[idx].enabled = (postChannels[idx].enabled === false) ? true : false;
Bot.setProperty("postChannels", postChannels, "json");

Bot.runCommand("/pcList");
