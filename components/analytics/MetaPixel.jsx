"use client";

import { Suspense, useContext, useEffect, useRef } from "react";
import Script from "next/script";
import { usePathname, useSearchParams } from "next/navigation";
import { MyContext } from "@/context/MyProvider";
import {
  META_PIXEL_ID,
  extractMetaUserData,
  trackPageView,
} from "@/lib/metaPixel";

const MetaPixelRouteTracker = () => {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { newUser } = useContext(MyContext);
  const lastTrackedUrlRef = useRef(null);
  const userRef = useRef(newUser);

  useEffect(() => {
    userRef.current = newUser;
  }, [newUser]);

  useEffect(() => {
    if (!META_PIXEL_ID) return;

    const search = searchParams?.toString() || "";
    const currentUrl = search ? `${pathname}?${search}` : pathname;

    if (lastTrackedUrlRef.current === currentUrl) return;
    lastTrackedUrlRef.current = currentUrl;

    trackPageView(extractMetaUserData(userRef.current));
  }, [pathname, searchParams]);

  return null;
};

const MetaPixel = () => {
  if (!META_PIXEL_ID) return null;

  return (
    <>
      <Script
        id="meta-pixel-base"
        strategy="afterInteractive"
        dangerouslySetInnerHTML={{
          __html: `
            !function(f,b,e,v,n,t,s)
            {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
            n.callMethod.apply(n,arguments):n.queue.push(arguments)};
            if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
            n.queue=[];t=b.createElement(e);t.async=!0;
            t.src=v;s=b.getElementsByTagName(e)[0];
            s.parentNode.insertBefore(t,s)}(window, document,'script',
            'https://connect.facebook.net/en_US/fbevents.js');
            fbq('init', '${META_PIXEL_ID}');
          `,
        }}
      />
      <noscript>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          height="1"
          width="1"
          style={{ display: "none" }}
          src={`https://www.facebook.com/tr?id=${META_PIXEL_ID}&ev=PageView&noscript=1`}
          alt=""
        />
      </noscript>
      <Suspense fallback={null}>
        <MetaPixelRouteTracker />
      </Suspense>
    </>
  );
};

export default MetaPixel;
