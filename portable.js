// Restore portable paths after the first save sets the project directory.
const packed = [];
for (const image of D.images) {
  if (image.packed_file || image.source === "MOVIE") {
    image.filepath_raw = "//assets/" + image.name;
    if (image.packed_file) packed.push(image.name);
  }
}
return packed;
