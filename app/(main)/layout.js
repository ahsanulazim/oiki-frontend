import Sidebar from "@/components/Sidebar";
import MetaPixel from "@/components/analytics/MetaPixel";

const layout = ({ children }) => {
  return (
    <>
      <MetaPixel />
      <Sidebar>{children}</Sidebar>
    </>
  );
};

export default layout;
