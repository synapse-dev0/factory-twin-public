# Security Policy

Factory Twin is a client-side 3D prototype. It has no backend service, authentication, or connection to production, customer or personal data. Security reports are still welcome for the code, build pipeline, dependencies and any unintended data exposure.

## Supported versions

Only the latest `main` branch is supported. There are no versioned releases yet.

## Reporting a vulnerability

Please report security issues privately through this repository's **Security** tab using **Report a vulnerability**. Do not open a public issue for a vulnerability report.

A useful report includes:

- a short description of the issue and its impact;
- affected files, commit or build;
- steps to reproduce or a proof of concept;
- browser, operating system and Node.js version;
- any suggested mitigation;
- whether any sensitive or personal information may have been exposed.

Please avoid attaching real customer, plant or personal data. Use synthetic examples instead. Maintainers will review reports as capacity allows and coordinate disclosure with the reporter.

## Scope

Examples of in-scope reports include unintended data exposure, cross-site scripting in rendered content, unsafe handling of external input, compromised or malicious dependencies, and build or deployment configuration that could expose secrets. Rendering glitches, simulation accuracy and performance regressions are product issues; use the public issue tracker for those.
