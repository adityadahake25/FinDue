
# FinDue — AI-Powered Financial Due-Diligence Platform

FinDue is a modern financial due-diligence platform designed to help users analyze company financial information, evaluate financial ratios, and assess potential financial risks through an intuitive dashboard.

## ✨ Features

- **Dashboard:** View financial information and key metrics.
- **Company Management:** Browse and manage company profiles.
- **Financial Records:** Access and organize company financial data.
- **Financial Ratio Analysis:** Evaluate important financial ratios.
- **Risk Assessment:** Support financial risk evaluation.
- **Authentication:** Login, registration, and password recovery interfaces.
- **Modern UI:** Responsive interface with light and dark themes.

## 🛠️ Tech Stack

- **Framework:** Next.js (App Router)
- **Language:** TypeScript
- **UI:** React, Tailwind CSS, shadcn/ui
- **Backend / Database:** Supabase
- **Additional Configuration:** Firebase
- **Icons:** Lucide React

## 📁 Project Structure

```text
findue/
├── src/
│   ├── app/
│   │   ├── dashboard/
│   │   ├── login/
│   │   ├── register/
│   │   ├── forgot-password/
│   │   └── reset-password/
│   ├── components/
│   │   ├── dashboard/
│   │   ├── landing/
│   │   └── ui/
│   ├── lib/
│   │   ├── supabase/
│   │   └── firebase/
│   └── proxy.ts
├── components.json
├── package.json
└── README.md
```

## 🚀 Getting Started

### Prerequisites

- Node.js
- npm
- Supabase project credentials, if using Supabase features

### 1. Clone the repository

```bash
git clone https://github.com/adityadahake25/FinDue.git
cd FinDue
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env.local` file in the project root and add the environment variables required by your application.

Example for Supabase:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_publishable_key
```

Use the exact variable names expected by your application. Configure Firebase variables too if your implementation requires them.

Never commit real credentials or secret keys to GitHub.

### 4. Start the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## 📦 Available Scripts

```bash
npm run dev      # Start development server
npm run build    # Build for production
npm run start    # Start production server
npm run lint     # Run lint checks, if configured
```

## 🔐 Security

- Keep environment variables and private credentials out of version control.
- Apply appropriate authentication and authorization checks.
- Protect sensitive financial information.
- Validate user input and secure database access.

## 🗺️ Future Enhancements

- Automated financial risk scoring
- Advanced financial ratio analysis
- AI-assisted financial insights
- Interactive financial visualizations
- Exportable due-diligence reports

## 👨‍💻 Author

**Aditya Dahake**

GitHub: [@adityadahake25](https://github.com/adityadahake25)

---

*FinDue — Making financial due diligence more accessible and insightful.*
