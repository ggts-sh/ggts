library(ggplot2)
library(palmerpenguins)

ggplot(
  na.omit(penguins),
  aes(x = flipper_length_mm, y = body_mass_g, color = species)
) +
  geom_point(alpha = 0.7) +
  geom_smooth(method = "lm", se = FALSE) +
  scale_color_brewer(palette = "Dark2") +
  theme_minimal() +
  theme(legend.position = "bottom") +
  labs(
    title = "Palmer penguin body mass and flipper length",
    subtitle = "Adults on three Antarctic islands, 2007 to 2009",
    x = "Flipper length (mm)",
    y = "Body mass (g)",
    color = "Species"
  )
