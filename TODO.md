
## VK selectors to verify

- The VK fixtures (`test/fixtures/vk/wall.html`, `feed.html`, `mobile.html`) are hand-built from reduced, realistic public markup for this run; they were not captured from live VK pages. Verify selectors against live desktop VK (`.wall_item[data-post-id]`, `.wall_post_text`, `.page_post_sized_thumbs img`, `.like_btns`, `.post_ad_mark`) and live mobile VK (`.feed_wall [data-post-id]`, `.wall_text`, `.like_wr`).
