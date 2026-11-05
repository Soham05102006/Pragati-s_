import "./../styles/sidebar.css";
import SidebarItem from "./SidebarItem";
import { sidebarItems } from "./sidebarData";

const Sidebar = ({ openSidebar, setOpenSidebar }) => {
  return (
    <div className={`sidebar${openSidebar ? " sidebar-open" : ""}`}>
      <div className="sidebar-menu">
        {sidebarItems.map((item) => (
          <SidebarItem
            key={item.name}
            item={item}
            onClick={() => setOpenSidebar && setOpenSidebar(false)}
          />
        ))}
      </div>
    </div>
  );
};

export default Sidebar;
