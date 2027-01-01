(() => {
  const filters = document.querySelector(".filters");
  const search = filters.querySelector("input");
  const buttons = filters.querySelectorAll("button");
  const posts = document.querySelectorAll(".post-list > li");
  const status = document.querySelector(".filter-status");
  let topic = "";

  function filter() {
    const query = search.value.trim().toLowerCase();
    let count = 0;
    for (const post of posts) {
      const matchesTopic = !topic || post.dataset.topics.split(" ").includes(topic);
      post.hidden = !matchesTopic || !post.textContent.toLowerCase().includes(query);
      if (!post.hidden) count++;
    }
    status.textContent = count === 0 ? "No matching posts. Try a different topic or search."
      : topic || query ? count + (count === 1 ? " post" : " posts") : "";
  }

  for (const button of buttons) {
    button.addEventListener("click", () => {
      topic = button.dataset.topic;
      for (const option of buttons) option.setAttribute("aria-pressed", option === button);
      filter();
    });
  }
  search.addEventListener("input", filter);
  filters.hidden = false;
  filter();
})();
