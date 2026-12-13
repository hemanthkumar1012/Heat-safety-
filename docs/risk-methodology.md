# Heat screening methodology

## Purpose and limitation

The first release uses a **screening score** to prioritise attention. It is not a measured Wet Bulb Globe Temperature (WBGT), not a medical prediction, and not a safe-work clearance. It must not be used to instruct a person to continue working. Real deployment requires local occupational-health review, on-site validation and configuration under applicable Indian rules and employer procedures.

## Inputs

- Air temperature (°C)
- Relative humidity (%)
- Wind speed (m/s)
- Solar exposure category (shade / mixed / direct sun)
- Workload (light / moderate / heavy)
- Acclimatisation context (acclimatised / unknown / not acclimatised)

The model creates an explainable 0–100 attention score using independent contributions from heat, humidity, low wind, radiant exposure, workload and acclimatisation uncertainty. It maps the score to four internal attention bands: routine, elevated, high and critical. These bands are prototype prioritisation labels, not statutory exposure thresholds. See the implementation and tests for exact coefficients.

## Operational response

A band is never a permission to work. A higher band triggers review of the task and shift, water access, shade/cooling, rest arrangements, buddy checks and supervisor escalation. If anyone reports confusion, collapse, fainting, seizures or other serious symptoms, stop work and activate the site's emergency response and urgent medical care. Do not wait for an app alert or score.

## Validation required before field use

1. Collect paired forecasts and calibrated on-site measurements at representative worksites and times.
2. Where WBGT is needed, use a suitable calibrated WBGT instrument operated according to its instructions; temperature/humidity alone are insufficient.
3. Record instrument model, calibration status, measurement position, sun/shade, time and quality flags.
4. Compare model estimates against measurements and assess performance by work type, geography and season.
5. Have occupational-health experts set thresholds and action protocols for the actual regulatory and workplace context.
6. Run a supervised pilot with worker feedback, informed consent and clear emergency procedures.
7. Retain a human supervisor in the loop and document all overrides.

## Ethical requirements

- Never rank workers by individual risk or use breaks as a disciplinary signal.
- Show only the minimum data required for workplace protection.
- Do not infer health diagnoses, hydration status or fitness to work.
- Provide accessible messages in a worker's preferred language.
- Give workers a way to report concerns without retaliation.
