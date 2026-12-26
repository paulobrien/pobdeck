import { z } from 'zod'

const figure = z.number().nullable()
const conditions = z.string().describe('Such as “Light rain”. Empty if it is not known.')
export const forecastSchema = z.object({
  now: z.object({
    temperature: z.number(),
    feelsLike: figure,
    conditions,
    isDay: z.boolean(),
    windSpeed: figure,
  }),
  days: z
    .array(
      z.object({
        date: z.string(),
        conditions,
        high: figure,
        low: figure,
        chanceOfRain: figure.describe('The highest in the day, from 0 to 100. Snow counts too.'),
      }),
    )
    .describe('Today at that place comes first.'),
  units: z.object({ temperature: z.string(), windSpeed: z.string() }),
})
export type Forecast = z.infer<typeof forecastSchema>
