This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

If you are a new developer to this project, run

```bash
npm install
npm run build
```

Once the build is successful, you can begin developing your application on the dev server using

```bash
npm run dev
```

## Project Structure

It is important that the project structure is maintained throughout the project.

project-root/
│
├── main/
│   ├── components/                      - Reusable UI components
│   │
│   ├── screens/                         - Jurisdiction-specific screens
│   │
│   ├── services/                        - Services and API integrations
│   │
│   ├── utils/                           - Utility functions
│   │
│   ├── contexts/                        - React contexts
│   │
│   ├── types/                           - Typescript definitions and interfaces
│   │
│   ├── data/                            - JSON files
│   │
│   └── hooks/                           - Custom React hooks
│
├── workflows/                           - Workflow definitions (as files)
│
├── configs/                             - Configuration files
│
├── public/                              - Public assets
│
├── tests/                               - Tests
│
├── shadcn/                              - Shadcn components, ui, libraries, utils, etc.
│
├── docs/                                - Documentation
│
├── components.json                      - COmponents file for Shadcn
│
└── package.json                         - Project dependencies


## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.
