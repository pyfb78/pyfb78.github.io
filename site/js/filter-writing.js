(() => {
  const filters = document.querySelector(".filters");
  const buttons = filters.querySelectorAll("button");
  const posts = Array.from(document.querySelectorAll(".post-list > li"), post => ({
    post,
    topics: Array.from(post.querySelectorAll(".post-tags a"), tag => tag.dataset.topic),
  }));
  const status = document.querySelector(".filter-status");
  const url = new URL(location.href);

  function selectTopic(topic) {
    let count = 0;
    for (const { post, topics } of posts) {
      post.hidden = !!topic && !topics.includes(topic);
      if (!post.hidden) count++;
    }
    status.textContent = topic ? count + (count === 1 ? " post" : " posts") : "";

    for (const button of buttons) {
      button.setAttribute("aria-pressed", button.dataset.topic === topic);
    }
    if (url.searchParams.has("topic") && url.searchParams.get("topic") !== topic) {
      if (topic) url.searchParams.set("topic", topic);
      else url.searchParams.delete("topic");
      history.replaceState(history.state, "", url);
    }
  }

  for (const control of document.querySelectorAll("[data-topic]")) {
    control.addEventListener("click", event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      selectTopic(control.dataset.topic);
    });
  }
  filters.hidden = false;
  const requested = url.searchParams.get("topic");
  selectTopic(Array.from(buttons).some(button => button.dataset.topic === requested) ? requested : "");
})();
