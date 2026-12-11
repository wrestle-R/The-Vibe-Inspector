# Older pages I ran past Duncan

I tested version 0.3.0 in the installed Firefox 159.0 toolbar on December 11, 2026. I used the same preset desktop window for all 24 pages and started each page at the top. All 24 returned Case dismissed. Twenty scored 0%, and the other four scored 3% or 4%.

I picked pages dated 2020 or earlier. Some are fixed versions or preserved sites. Others have newer site shells around the older writing. The year is the date of the content, design, or version tested. The add-on has no special cases for these pages.

| Page | Year | What was loaded | 0.2.0 | 0.3.0 | Clues in 0.3.0 |
| --- | ---: | --- | ---: | ---: | --- |
| [CERN's first website, W3C mirror](https://www.w3.org/History/19921103-hypertext/hypertext/WWW/TheProject.html) | 1992 | dated historical mirror | 0% | 0% | None |
| [Space Jam](https://www.spacejam.com/1996/) | 1996 | official archived film site | 0% | 0% | None |
| [CSS2 recommendation](https://www.w3.org/TR/1998/REC-CSS2-19980512/) | 1998 | dated original recommendation | 0% | 0% | None |
| [HTTP/1.1 RFC 2616](https://www.rfc-editor.org/rfc/rfc2616.html) | 1999 | dated document with current RFC reader layout | 0% | 0% | None |
| [XHTML 1.0 recommendation](https://www.w3.org/TR/2000/REC-xhtml1-20000126/) | 2000 | dated original recommendation | 0% | 0% | None |
| [CSS Zen Garden, Tranquille](https://csszengarden.com/001/) | 2003 | original design on the maintained Zen Garden site | 0% | 0% | None |
| [CSS Zen Garden, Mid Century Modern](https://csszengarden.com/004/) | 2003 | early original design on the maintained Zen Garden site | 0% | 0% | None |
| [Weaving the Web](https://www.w3.org/People/Berners-Lee/Weaving/Overview.html) | 1999 | original W3C book page | — | 0% | None |
| [Folklore.org, Revolution in the Valley](https://www.folklore.org/Revolution_in_the_Valley.html) | 2004 | dated story, website since received maintenance | 0% | 0% | None |
| [The Million Dollar Homepage](https://milliondollarhomepage.com/) | 2005 | original pixel-grid site | 0% | 0% | None |
| [Apple introduces the iPhone](https://www.apple.com/newsroom/2007/01/09Apple-Reinvents-the-Phone-with-iPhone/) | 2007 | dated press release with current Apple site layout | 17% | 4% | Frosted panels × 2 |
| [Mozilla Firefox 3.6 announcement](https://blog.mozilla.org/blogarchive/blog/2010/01/21/firefox-3-6-release/) | 2010 | dated archived release post | 0% | 0% | None |
| [Mozilla Firefox 3.6.10 release notes](https://website-archive.mozilla.org/www.mozilla.org/firefox_releasenotes/en-us/firefox/3.6.10/releasenotes/) | 2010 | official archived release page | 15% | 3% | Gradient backgrounds × 1 |
| [HTML5 recommendation](https://www.w3.org/TR/2014/REC-html5-20141028/) | 2014 | dated original recommendation | 0% | 0% | None |
| [GCC 4.8.5 manual](https://gcc.gnu.org/onlinedocs/gcc-4.8.5/gcc/) | 2015 | version-pinned manual | 0% | 0% | None |
| [PostgreSQL 9.6 manual](https://www.postgresql.org/docs/9.6/index.html) | 2016 | version-pinned manual with current documentation layout | 0% | 0% | None |
| [The Linux kernel 4.14 docs](https://www.kernel.org/doc/html/v4.14/) | 2017 | version-pinned docs | 0% | 0% | None |
| [Bootstrap 4 Album](https://getbootstrap.com/docs/4.0/examples/album/) | 2018 | version-pinned card-grid demo | 0% | 4% | Matching card rows × 9 |
| [Bootstrap 4 Pricing](https://getbootstrap.com/docs/4.0/examples/pricing/) | 2018 | version-pinned pricing demo | 0% | 4% | Matching card rows × 3 |
| [Bootstrap 4 Jumbotron](https://getbootstrap.com/docs/4.0/examples/jumbotron/) | 2018 | version-pinned marketing demo | 0% | 0% | None |
| [WCAG 2.1 recommendation](https://www.w3.org/TR/2018/REC-WCAG21-20180605/) | 2018 | dated original recommendation | 0% | 0% | None |
| [Rust 1.35 book](https://doc.rust-lang.org/1.35.0/book/) | 2019 | version-pinned book | 0% | 0% | None |
| [Python 3.8.0 docs](https://docs.python.org/release/3.8.0/) | 2019 | version-pinned docs | 0% | 0% | None |
| [Python 2.7.18 docs](https://docs.python.org/release/2.7.18/) | 2020 | version-pinned docs | 0% | 0% | None |

The first run reached 23 of its 24 pages. The Art of Unix Programming site timed out in Firefox. I replaced that URL with the original W3C book page for Weaving the Web, which is why its earlier score is blank.

The old build gave the synthetic layout-only control 100%. It saw a colorful design and counted the tagline quoted as an example. The new build gave it 16% and dismissed the case. The marketing control still hit 100%, and the plain article hit 0%.

The Apple press release had a frosted panel in the current Apple wrapper. The archived Firefox notes had a gradient. The Bootstrap demos had real rows of cards. Duncan saw those patterns and reduced the points because the rest of the evidence did not line up.

The [corpus](../tests/fixtures/legacy-pages.json) and [scoring tests](scoring-test-plan.md) are in the repo. The dated legacy cases include the [W3C mirror of the original Web project](https://www.w3.org/History/19921103-hypertext/hypertext/WWW/TheProject.html), the [Bootstrap 4 release examples](https://blog.getbootstrap.com/2018/01/18/bootstrap-4/), and the [original CSS Zen Garden project](https://daveshea.com/projects/zen/).
