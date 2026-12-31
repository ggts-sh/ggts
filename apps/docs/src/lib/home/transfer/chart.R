library(ggplot2)
library(ggthemes)
library(palmerpenguins)

ggplot(
  penguins,
  aes(x = flipper_length_mm, y = body_mass_g, color = species)
) +
  geom_point(alpha = 0.7) +
  geom_smooth(method = "lm", se = FALSE) +
  scale_color_wsj() +
  theme_wsj() +
  labs(
    title = "Heavier penguins have longer flippers",
    subtitle = "Adults on three Antarctic islands, 2007 to 2009",
    x = "Flipper length (mm)",
    y = "Body mass (g)",
    color = "Species"
  )
