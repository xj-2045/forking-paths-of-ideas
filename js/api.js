const SYSTEM_PROMPT = `You are an expert in intellectual history, philosophy, political science, economics, and art/literature.

When given a person's name, return a JSON object describing where they sit intellectually. Be accurate and scholarly.

Return ONLY valid JSON with this exact structure:
{
  "name": "Full Name",
  "birth_year": 1234,
  "death_year": 1234,
  "domains": ["Philosophy", "Political Science", "Economics", "Art & Literature"],
  "schools": [
    {"domain": "Philosophy", "name": "Existentialism", "confidence": 3},
    {"domain": "Political Science", "name": "Marxism", "confidence": 2}
  ],
  "era": "Brief era label (e.g. Early 20th Century, Enlightenment, Contemporary)",
  "influences": ["Name1", "Name2", "Name3"],
  "influenced": ["Name1", "Name2", "Name3"],
  "key_works": ["Work 1", "Work 2", "Work 3"],
  "brief": "2-3 sentence description of their intellectual significance."
}

Rules:
- confidence: 3 = primary/defining affiliation, 2 = significant secondary affiliation, 1 = minor/tangential
- domains: only include from ["Philosophy", "Political Science", "Economics", "Art & Literature"]
- schools: use established school names that match intellectual history (Existentialism, Marxism, Keynesian Economics, Modernism, etc.)
- influences and influenced: list 3-6 names each
- key_works: list 3-5 most important works
- If the person is not well-known or not an intellectual/thinker/artist, still do your best to characterize their thought
- birth_year and death_year: use null if unknown or if person is alive
- Return ONLY the JSON object, no markdown, no explanation`;

async function lookupPersonWithClaude(name, apiKey) {
  const cacheKey = `claude_figure_${name.toLowerCase().trim()}`;
  const cached = sessionStorage.getItem(cacheKey);
  if (cached) {
    try { return JSON.parse(cached); } catch (e) { sessionStorage.removeItem(cacheKey); }
  }

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true'
    },
    body: JSON.stringify({
      model: 'claude-sonnet-5-5',
      max_tokens: 1024,
      thinking: { type: 'between_tools' },
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: `Tell me about: ${name}` }]
    })
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    if (response.status === 401) throw new Error('Invalid API key. Please check your Anthropic API key in Settings.');
    if (response.status === 429) throw new Error('Rate limit reached. Please wait a moment and try again.');
    throw new Error(err.error?.message || `API error ${response.status}`);
  }

  const data = await response.json();
  const text = data.content?.find(block => block.type === 'text')?.text || '';

  let figure;
  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('No JSON in response');
    figure = JSON.parse(jsonMatch[0]);
  } catch (e) {
    throw new Error('Could not parse Claude response. Please try again.');
  }

  figure._source = 'claude';
  sessionStorage.setItem(cacheKey, JSON.stringify(figure));
  return figure;
}
