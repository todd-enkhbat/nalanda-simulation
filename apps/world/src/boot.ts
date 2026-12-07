// Start the kit, sculpture and terrain downloads now, alongside the main chunk.
import "./preload";

performance.mark("nalanda-boot");
import("./main").catch((error) => {
  console.error("Unable to open the world", error);
  const status = document.querySelector("[data-loading]");
  if (status)
    status.textContent =
      "The scene could not be loaded. Check your connection or reopen the saved offline edition.";
  document
    .querySelector<HTMLButtonElement>("[data-retry]")
    ?.removeAttribute("hidden");
});
document
  .querySelector("[data-retry]")
  ?.addEventListener("click", () => location.reload());
