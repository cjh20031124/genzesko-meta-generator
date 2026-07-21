# OG Meta Generator

A dependency-free, open-source Open Graph meta tag generator with live social preview, quality checks, and one-click copy.

![OG Meta Generator preview](assets/og-preview.svg)

## Features

- Guided inputs for SEO, Open Graph, and X/Twitter metadata
- Required-field validation and practical quality recommendations
- Live LinkedIn, X, and Slack-style preview modes
- OG health score
- Safe HTML attribute escaping in generated output
- One-click code copy
- Responsive neobrutalist interface
- No login, API key, analytics, database, or backend
- Direct GitHub Pages deployment with no build step

## Publish on GitHub Pages

1. Create a new public GitHub repository.
2. Upload all files in this folder to the repository root.
3. Open **Settings → Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**.
5. Select the `main` branch and `/ (root)` folder, then save.
6. GitHub will display the public site URL after deployment.

Because the project contains plain HTML, CSS, and JavaScript, no package installation or build command is required.

## Personalize the project

Edit `site-config.js` to replace:

- `ownerName`
- `repositoryUrl`
- Email address
- GitHub profile
- LinkedIn profile
- Instagram profile

Update the default `<title>` and description in `index.html` if you rename the project.

## Run locally

You can open `index.html` directly. For more consistent browser behavior, serve the folder locally:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080`.

## Project structure

```text
og-meta-generator/
├── assets/
│   ├── favicon.svg
│   └── og-preview.svg
├── .nojekyll
├── 404.html
├── index.html
├── LICENSE
├── README.md
├── script.js
├── site-config.js
└── styles.css
```

## Privacy

All form processing happens in the visitor's browser. The project does not transmit, store, or track submitted metadata.

## Known limitation

Social previews are approximations. Each platform controls its own crawler, caching, text truncation, and image cropping behavior. Users should test the final deployed URL with the platform's official inspection or debugging tool.

## Contributing

Issues and pull requests are welcome. Suggested contribution areas include:

- More platform preview layouts
- Additional metadata types for articles, products, and profiles
- Better internationalization and locale support
- Accessibility testing
- Automated browser tests

## License

Released under the [MIT License](LICENSE).
