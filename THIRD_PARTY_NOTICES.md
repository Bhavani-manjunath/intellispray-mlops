# Third-Party Notices

This inventory records sources and license information checked for this repository. It is not a project license, does not grant rights to the project, and does not replace the terms supplied by each upstream provider. No project `LICENSE` file is added here.

## PlantVillage dataset

The project uses the tomato color subset (`raw/color`) of the [PlantVillage dataset](https://github.com/spMohanty/PlantVillage-Dataset), identified locally by upstream commit `7f7ecc7e1eaca78107e3affe7cb5abd9427e139a`. The associated [Hugging Face dataset card](https://huggingface.co/datasets/mohanty/PlantVillage) declares `cc-by-sa-3.0`. However, the [upstream GitHub repository metadata](https://api.github.com/repos/spMohanty/PlantVillage-Dataset) reports no recognized license, and the repository has no `LICENSE` file. The Hugging Face declaration could not be independently verified against the rights for the original images. The project's dataset metadata therefore records the license as **Unverified**. Confirm rights and attribution/share-alike obligations with the rights holder before redistributing any images.

Raw and processed dataset images are DVC-managed and are not included in Git. The DVC pointer is metadata only; it is not a copy or grant of rights to the images.

Suggested scholarly citation:

> Mohanty, S. P., Hughes, D. P., and Salathé, M. (2016). “Using Deep Learning for Image-Based Plant Disease Detection.” *Frontiers in Plant Science*, 7. <https://doi.org/10.3389/fpls.2016.01419>

## Frontend libraries

The frontend lockfile resolves these direct dependencies. License identifiers below were read from locally installed package metadata:

| License reported | Packages |
| --- | --- |
| MIT | `@tailwindcss/vite`, `@types/canvas-confetti`, `@types/react`, `@types/react-dom`, `@vitejs/plugin-react`, `clsx`, `react`, `react-dom`, `tailwind-merge`, `tailwindcss`, `vite` |
| ISC | `canvas-confetti`, `lucide-react` |

These packages are installed by the package manager; their source distributions are not vendored in this repository.

## Python libraries

Python dependencies are declared in `requirements.txt` and `requirements-inference.txt`, rather than copied into the repository. The following license descriptions were reported by locally installed package metadata:

| Package | License reported by installed metadata |
| --- | --- |
| Pillow | MIT-CMU |
| NumPy | BSD License |
| OpenCV Python | Apache Software License |
| Matplotlib | Python Software Foundation License |
| scikit-learn | BSD-3-Clause |
| FastAPI | MIT |
| Uvicorn | BSD-3-Clause |
| python-multipart | Apache-2.0 |
| Pydantic | MIT |
| HTTPX | BSD License |
| Requests | Apache Software License |
| DVC | Apache-2.0 |
| MLflow | Apache Software License |
| PyYAML | MIT License |
| pytest | MIT License |

The locally installed metadata did not provide a clear license identifier for PyTorch, torchvision, python-dotenv, or pytest-cov. License details for those packages, transitive dependencies, and the container-specific OpenCV wheel were not independently audited here; consult each distribution's current license and notices before redistributing built artifacts.

## Demo illustrations

`frontend/src/assets/sampleLeaves.js` generates synthetic leaf diagrams and demo attention maps from SVG geometry in project code. They replace unverified bundled illustrations; no dataset photographs, remote images, or third-party image assets are embedded. The `http://www.w3.org/2000/svg` value is the standard SVG namespace identifier, not a remote asset URL. No separate asset license is asserted; project rights remain subject to a project license chosen by the owner.

## Agricultural treatment references

`frontend/src/data/indiaTreatmentReferences.js` retains links to official PPQS product-label PDFs and the cited ePest Odisha supporting document:

- [Azoxystrobin 11.5% + Mancozeb 30% WP — PPQS label](https://ppqs.gov.in/sites/default/files/azoxystrobin_11.5_mancozeb_30_wp93fcrystal_crop_protection_ltd_1-merged.pdf)
- [Ziram 27.5% SC — PPQS label](https://ppqs.gov.in/sites/default/files/ziram_27_sc_93f_syngenta_india_limited.pdf)
- [Major Uses of Pesticides as on 1 January 2021 — ePest Odisha](https://www.epestodisha.nic.in/public/documents/Major%20Use%20as%20on%201.01.2021.pdf)

The application keeps concise structured reference fields, source links, and project-authored cautions; it does not reproduce full label documents. The reuse terms of these source documents have not been independently established. Always follow the exact current, registered product label and local authority guidance. The application does not invent pesticide dosages or determine infection severity.

## Project license status

This repository currently has no project `LICENSE` file. That is intentional pending the owner's approval. Public availability of the repository should not be read as permission to reuse its original code or assets.
