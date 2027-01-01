(() => {
  const filters = document.querySelector(".filters");
  const search = filters.querySelector("input");
  const buttons = filters.querySelectorAll("button");
  const posts = Array.from(document.querySelectorAll(".post-list > li"), post => ({
    post,
    topics: Array.from(post.querySelectorAll(".post-tags a"), tag => tag.dataset.topic),
  }));
  const status = document.querySelector(".filter-status");
  const url = new URL(location.href);
  let topic = "";

  function filter() {
    const query = search.value.trim().toLowerCase();
    let count = 0;
    for (const { post, topics } of posts) {
      const matchesTopic = !topic || topics.includes(topic);
      post.hidden = !matchesTopic || !post.textContent.toLowerCase().includes(query);
      if (!post.hidden) count++;
    }
    status.textContent = count === 0 ? "No matching posts. Try a different topic or search."
      : topic || query ? count + (count === 1 ? " post" : " posts") : "";
  }

  function selectTopic(value) {
    topic = value;
    for (const button of buttons) {
      button.setAttribute("aria-pressed", button.dataset.topic === topic);
    }
    if (url.searchParams.has("topic") && url.searchParams.get("topic") !== topic) {
      if (topic) url.searchParams.set("topic", topic);
      else url.searchParams.delete("topic");
      history.replaceState(history.state, "", url);
    }
    filter();
  }

  for (const control of document.querySelectorAll("[data-topic]")) {
    control.addEventListener("click", event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      selectTopic(control.dataset.topic);
    });
  }
  search.addEventListener("input", filter);
  filters.hidden = false;
  const requested = url.searchParams.get("topic");
  selectTopic(Array.from(buttons).some(button => button.dataset.topic === requested) ? requested : "");
})();
