console.log("Site Slash extension loaded");

// Show page action on all tabs
browser.tabs.onUpdated.addListener((tabId) => {
  browser.pageAction.show(tabId);
});

// Handle page action click
browser.pageAction.onClicked.addListener(async (tab) => {
  console.log("Extension button clicked", tab);

  if (!tab.url) {
    console.error("No tab URL found");
    return;
  }

  try {
    const tabUrl = new URL(tab.url);
    const hostname = tabUrl.hostname;

    // Skip internal pages
    if (!hostname || tabUrl.protocol.startsWith("about:") || tabUrl.protocol.startsWith("moz-")) {
      console.log("Skipping internal page");
      return;
    }

    // Get domain variants - fix for domains like .co.nz
    const domainParts = hostname.split('.');
    let rootDomain;
    
    // Handle special cases like .co.nz, .com.au, etc.
    if (domainParts.length >= 3 && (domainParts[domainParts.length - 2] === 'co' || domainParts[domainParts.length - 2] === 'com')) {
      // For domains like shop.kindo.co.nz, the root should be kindo.co.nz
      rootDomain = domainParts.slice(-3).join('.');
    } else if (domainParts.length > 2) {
      // For regular domains like subdomain.example.com, root should be example.com
      rootDomain = domainParts.slice(-2).join('.');
    } else {
      rootDomain = hostname;
    }
    
    const hostnames = [hostname, rootDomain];
    
    console.log("Clearing data for hostnames:", hostnames);

    // Method 1: Try direct cookie removal via cookies API
    console.log("Removing cookies directly...");
    await removeCookiesDirectly(hostname, tabUrl.protocol);

    // Method 2: Try localStorage via content script injection
    console.log("Clearing localStorage via content script...");
    try {
      await browser.tabs.executeScript(tab.id, {
        code: `
          console.log("Content script: Clearing localStorage and sessionStorage");
          try {
            localStorage.clear();
            sessionStorage.clear();
            console.log("Content script: Storage cleared successfully");
          } catch (e) {
            console.error("Content script: Error clearing storage:", e);
          }
        `
      });
    } catch (scriptError) {
      console.warn("Could not inject content script:", scriptError);
    }

    // Method 3: Try browsingData API as fallback
    console.log("Trying browsingData API...");
    try {
      await browser.browsingData.removeCookies({ hostnames });
      await browser.browsingData.removeLocalStorage({ hostnames });
      console.log("browsingData API succeeded");
    } catch (bdError) {
      console.warn("browsingData API failed:", bdError);
    }

    // Remove history
    await removeHistory(rootDomain);

    console.log("All cleanup attempts completed");
    
    // Reload the page
    await browser.tabs.reload(tab.id);
    console.log("Page reloaded");

  } catch (error) {
    console.error("Error in extension:", error);
    // Show error notification
    try {
      await browser.notifications.create({
        type: "basic",
        iconUrl: "icons/icon-48.png",
        title: `Error removing data for ${hostname}`,
        message: error.toString()
      });
    } catch (notifError) {
      console.error("Could not show notification:", notifError);
    }
  }
});

// Direct cookie removal function
async function removeCookiesDirectly(hostname, protocol) {
  try {
    // Get all possible domain variations
    const domainParts = hostname.split('.');
    let domainsToCheck = [hostname];
    
    // Add root domain
    let rootDomain;
    if (domainParts.length >= 3 && (domainParts[domainParts.length - 2] === 'co' || domainParts[domainParts.length - 2] === 'com')) {
      rootDomain = domainParts.slice(-3).join('.');
    } else if (domainParts.length > 2) {
      rootDomain = domainParts.slice(-2).join('.');
    } else {
      rootDomain = hostname;
    }
    
    if (rootDomain !== hostname) {
      domainsToCheck.push(rootDomain);
    }
    
    // Add dot-prefixed versions (how cookies are often stored)
    domainsToCheck.push('.' + hostname);
    if (rootDomain !== hostname) {
      domainsToCheck.push('.' + rootDomain);
    }
    
    console.log("Checking for cookies on domains:", domainsToCheck);
    
    // Try to get ALL cookies first to see what's available
    const allCookies = await browser.cookies.getAll({});
    console.log(`Total cookies in browser: ${allCookies.length}`);
    
    // Filter cookies that match our domains
    const relevantCookies = allCookies.filter(cookie => {
      return domainsToCheck.some(domain => {
        return cookie.domain === domain || 
               cookie.domain === '.' + domain ||
               domain.endsWith(cookie.domain.replace('.', '')) ||
               cookie.domain.endsWith(domain);
      });
    });
    
    console.log(`Found ${relevantCookies.length} relevant cookies:`, relevantCookies.map(c => `${c.name} on ${c.domain}`));
    
    // Remove each relevant cookie
    for (const cookie of relevantCookies) {
      try {
        const cookieUrl = `http${cookie.secure ? 's' : ''}://${cookie.domain.startsWith('.') ? cookie.domain.substring(1) : cookie.domain}${cookie.path}`;
        const result = await browser.cookies.remove({
          url: cookieUrl,
          name: cookie.name
        });
        console.log(`Removed cookie: ${cookie.name} from ${cookie.domain}`, result);
      } catch (cookieError) {
        console.error(`Failed to remove cookie ${cookie.name}:`, cookieError);
      }
    }
    
  } catch (error) {
    console.error("Error removing cookies directly:", error);
  }
}

// Remove history function (from working extension)
async function removeHistory(hostnameDomain) {
  try {
    const historyItems = await browser.history.search({
      text: hostnameDomain,
      startTime: 0,
      maxResults: 1000
    });
    console.log("Found history items:", historyItems.length);
    
    return Promise.all(
      historyItems.map((historyItem) =>
        browser.history.deleteUrl({ url: historyItem.url })
      )
    );
  } catch (error) {
    console.error("Error removing history:", error);
    return Promise.resolve();
  }
}