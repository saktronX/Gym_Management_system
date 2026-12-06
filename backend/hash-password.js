const { hashPassword } = require("./password");

async function main() {
  let password = "";
  process.stdin.setEncoding("utf8");
  for await (const chunk of process.stdin) password += chunk;
  if (password.length < 12 || Buffer.byteLength(password) > 1024) {
    throw new Error("Enter a password of at least 12 characters and up to 1024 bytes.");
  }
  process.stdout.write(await hashPassword(password) + "\n");
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
