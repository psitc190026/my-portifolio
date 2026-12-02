import fs from "node:fs";
const head = fs.readFileSync("./maintenance-preview.html", "utf8").split("<body>")[0];
const body = fs.readFileSync("./_mnt-body.html", "utf8");
fs.writeFileSync("./maintenance-preview.html", head + body);
console.log("spliced", head.length + body.length);
