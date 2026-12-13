export default function Card({
  as: Component = "div",
  className = "",
  children,
  ...props
}) {
  const classes = ["card", className].filter(Boolean).join(" ");

  return <Component {...props} className={classes}>{children}</Component>;
}
