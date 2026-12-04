/*CMD
  command: /pcAutoToggle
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
if (!isAdmin) return;

var current = Bot.getProperty("auto_post_enabled");
var nextVal = (current === false) ? true : false;
Bot.setProperty("auto_post_enabled", nextVal, "boolean");

Bot.runCommand("/adminPostChannels");
