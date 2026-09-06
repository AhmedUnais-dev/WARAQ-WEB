# Past Papers Upload Guide

## Structure

Upload PDFs to Firebase Storage with this exact path structure:

```
past-papers/{board}/{grade}/{subject}/{year}_{session}.pdf
```

### Examples:

```
past-papers/BSEK/9/Physics/2024_Annual.pdf
past-papers/BSEK/10/Chemistry/2023_Supplementary.pdf
past-papers/BIEK/11/Mathematics/2024_Annual.pdf
past-papers/BIEK/12/English/2023_Annual.pdf
```

## How to Upload

### Method 1: Firebase Console (Easiest)

1. Go to **Firebase Console** → **Storage**
2. Click **Upload files**
3. Navigate to your PDF
4. Upload with the correct path structure

### Method 2: Firebase CLI

```bash
# Install Firebase CLI
npm install -g firebase-tools

# Login
firebase login

# Upload a file
firebase storage:upload ./Physics_2024.pdf past-papers/BSEK/9/Physics/2024_Annual.pdf
```

## Where to Get PDFs

### Free Sources:

1. **Adamjee Coaching**: https://adamjeecoaching.blogspot.com/p/past-year-papers.html
2. **Karachi Board Hub**: https://karachiboardhub.com/category/past-paper/
3. **Ilmkidunya**: https://www.ilmkidunya.com/past_papers/
4. **Tutoria.pk**: https://tutoria.pk/past-papers/karachi-board

### Download Process:

1. Go to one of the sites above
2. Find the paper you want (e.g., "Physics 9th Class 2024")
3. Click the download link
4. Save the PDF with the correct filename

## Naming Convention

| Field | Format | Example |
|-------|--------|---------|
| Board | BSEK or BIEK | BSEK |
| Grade | 9, 10, 11, or 12 | 9 |
| Subject | Full name | Physics |
| Year | 4-digit year | 2024 |
| Session | Annual or Supplementary | Annual |

**Filename**: `{year}_{session}.pdf` → `2024_Annual.pdf`

## Storage Limits

- **Firebase Free Tier**: 1GB storage, 10GB/month download
- **Average PDF size**: ~500KB
- **50 papers**: ~25MB (well within free tier)

## After Upload

Once you upload PDFs, the "Practice" button in the app will automatically:
1. Check Firebase Storage for the PDF
2. If found → open in new tab
3. If not found → show "not available yet" message

## Quick Start

1. Download 5-10 PDFs from Adamjee Coaching
2. Upload to Firebase Console with correct paths
3. Test the "Practice" button in your app
4. Add more PDFs over time

## Tips

- Start with **2024** and **2023** papers (most relevant)
- Focus on **core subjects**: Physics, Chemistry, Biology, Mathematics, English
- Add **Urdu** and **Pak Studies** for completeness
- You can always add more later — no rush!

---

**Questions?** Ask your AI assistant! 🔥
