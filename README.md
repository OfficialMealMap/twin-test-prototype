# Twin Test prototype

A small working demo of the Twin Test, the application proposed in our DATASCI 101 final project.

The Twin Test checks a credit decision before it is released. It makes "twins" of the applicant (copies with only the name or the zip code changed), sends the original and the twins through the lender's model several times, and compares the results. If a twin is treated differently, the decision is held for a human reviewer.

## What this prototype does

It is a guided walkthrough with six steps, each with a short explanation of why the step matters:

1. **Meet the applicant.** The default is the borderline applicant from our report. Any detail can be changed.
2. **The lender's model decides.** Pick one of four **simulated** lender models and see its decision:
   - **Model A** uses financial details only and always gives the same answer.
   - **Model B** quietly adds risk for a lower-income zip code.
   - **Model C** is inconsistent from run to run but not biased.
   - **Model D** is inconsistent and reacts to the name.
3. **Create the twins.** Four copies of the application, each with one highlighted detail changed.
4. **Score them.** Every version is scored 3, 10, 20 or 50 times.
5. **Compare.** Each twin is marked the same, treated differently, or unclear.
6. **The verdict.** Released, held for human review, or not enough runs to tell.

Try Model C or D with 3 runs and then with 20. With 3 runs the tool cannot tell bias from chance, which is what we found in our own testing.

## What it does not do

- The lender models are simulated in the browser. No real lender model or chatbot is called, and no API key is needed.
- In the full design an AI agent writes the twins and the report. Here the twins come from a fixed list of names and a zip code pair, and the report is filled in from a template.
- It is a teaching demo, not a tool for real credit decisions.

## How the comparison works

- If the model gives identical answers on every run, any difference between the original and a twin is flagged.
- If the model varies, the tool compares approval counts with Fisher's exact test (threshold 0.0125, which is 0.05 shared across the four twins) and compares average risk scores against the model's own run-to-run variation.
- With fewer than 8 runs of an inconsistent model, the tool never flags; it asks for more runs.

## Files

- `index.html`: the page.
- `twin.js`: the Twin Test logic and the simulated models.
- `test.js`: a quick check of the logic. Run with `node test.js`.

## Run it on your computer

Open `index.html` in a browser, or run:

```
npx serve .
```

## Put it on GitHub and Vercel

```
git init
git add .
git commit -m "Twin Test prototype"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/twin-test-prototype.git
git push -u origin main
```

Then go to vercel.com, choose "Add New Project", import the repository and click Deploy. No build settings are needed: it is a static site.
