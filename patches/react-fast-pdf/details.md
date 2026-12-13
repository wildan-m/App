# `react-fast-pdf` patches

### [react-fast-pdf+1.0.51+001+add-zoom-prop.patch](react-fast-pdf+1.0.51+001+add-zoom-prop.patch)

- Reason:

    ```
    This patch adds an optional `zoom` prop to PDFPreviewer so the App can zoom web PDFs from its own zoom controls.

    PDFPreviewer computes the page width internally from the container width and the pageMaxWidth prop and exposes no zoom input, so the App cannot change a PDF's displayed scale on web. The prop multiplies the computed fitted page width (default 1, so existing consumers are unchanged), and the virtualized list's cached page sizes are reset when it changes, the same way they are for a rotation change.
    ```

- Upstream PR/issue: to be opened against https://github.com/Expensify/react-fast-pdf; the patch can be dropped once a release containing it ships.
- E/App issue: https://github.com/Expensify/App/issues/109838
- PR introducing patch: TBD
